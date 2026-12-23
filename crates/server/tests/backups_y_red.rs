use std::fs;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::path::PathBuf;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use pedemonte_server::backups::{
    ListadoBackupsResponse, RegistroBackupItem, ResultadoRestauracion, crear_backup,
    rotar_backups_antiguos, validar_backup_sqlite,
};
use pedemonte_server::db::init_pool;
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::lan_discovery::{
    DISCOVERY_MAGIC, LanDiscoveryInfo, iniciar_descubrimiento_lan,
};
use tokio::net::UdpSocket;
use tower::ServiceExt;

fn temp_dir(label: &str) -> PathBuf {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("reloj valido")
        .as_nanos();
    let dir = std::env::temp_dir().join(format!("pedemonte-bkp-test-{label}-{nanos}"));
    fs::create_dir_all(&dir).expect("crear temp dir");
    dir
}

#[tokio::test]
async fn tc_019_backup_en_caliente_sha256_integridad_y_descarga() {
    let dir = temp_dir("caliente");
    let db_path = dir.join("pedemonte.db");
    let db_url = format!("sqlite://{}", db_path.to_string_lossy().replace('\\', "/"));
    let pool = init_pool(&db_url).await.expect("pool inicial");

    sqlx::query(
        "INSERT INTO clientes (nombre_razon_social, apellido, dni_cuit, telefono, activo, creado_en, actualizado_en)
         VALUES ('Juan', 'Perez', '2030111222', '3415001122', 1, '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')",
    )
    .execute(&pool)
    .await
    .expect("cliente insertado");

    let app = build_router(AppState::with_paths(pool.clone(), db_url, dir.clone()));

    let res_create = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/backups")
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(res_create.status(), StatusCode::CREATED);
    let body = res_create
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let created: RegistroBackupItem = serde_json::from_slice(&body).expect("json backup");
    assert_eq!(created.estado, "OK");
    assert_eq!(created.tipo, "MANUAL");
    assert_eq!(created.sha256.len(), 64);
    assert!(created.tamano_bytes > 0);
    assert_eq!(created.version_esquema, "0003");

    let (sha, schema) = validar_backup_sqlite(
        std::path::Path::new(&created.ruta_archivo),
        Some(&created.sha256),
    )
    .await
    .expect("backup valido");
    assert_eq!(sha, created.sha256);
    assert_eq!(schema, "0003");

    let res_list = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/backups")
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(res_list.status(), StatusCode::OK);
    let list_bytes = res_list
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let listado: ListadoBackupsResponse =
        serde_json::from_slice(&list_bytes).expect("json listado");
    assert_eq!(listado.items.len(), 1);
    assert!(!listado.alerta_sin_backup_reciente);

    let res_dl = app
        .oneshot(
            Request::builder()
                .uri(format!("/backups/{}/descargar", created.id))
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(res_dl.status(), StatusCode::OK);
    let dl_bytes = res_dl.into_body().collect().await.expect("body").to_bytes();
    assert_eq!(dl_bytes.len() as i64, created.tamano_bytes);

    pool.close().await;
    let _ = fs::remove_dir_all(&dir);
}

#[tokio::test]
async fn tc_019_rechaza_backup_corrupto_y_restaura_con_copia_de_emergencia() {
    let dir = temp_dir("restore");
    let db_path = dir.join("pedemonte.db");
    let db_url = format!("sqlite://{}", db_path.to_string_lossy().replace('\\', "/"));
    let pool = init_pool(&db_url).await.expect("pool inicial");

    sqlx::query(
        "INSERT INTO clientes (nombre_razon_social, apellido, dni_cuit, telefono, activo, creado_en, actualizado_en)
         VALUES ('Ana', 'Original', '2730000111', '3415000111', 1, '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')",
    )
    .execute(&pool)
    .await
    .expect("cliente 1");

    let state = AppState::with_paths(pool.clone(), db_url.clone(), dir.clone());
    let app = build_router(state.clone());

    let bkp_ok = crear_backup(&pool, &dir, "MANUAL")
        .await
        .expect("backup sano");
    let bkp_corrupto = crear_backup(&pool, &dir, "MANUAL")
        .await
        .expect("backup a corromper");
    fs::write(&bkp_corrupto.ruta_archivo, b"archivo corrupto").expect("corromper archivo");

    // Modificar datos activos despues del backup sano.
    sqlx::query(
        "INSERT INTO clientes (nombre_razon_social, apellido, dni_cuit, telefono, activo, creado_en, actualizado_en)
         VALUES ('Carlos', 'Posterior', '2030999888', '3415999888', 1, '2026-12-02T10:00:00Z', '2026-12-02T10:00:00Z')",
    )
    .execute(&pool)
    .await
    .expect("cliente 2");

    // Intentar restaurar backup corrupto debe fallar con 400 sin tocar datos activos.
    let res_bad = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/backups/{}/restaurar", bkp_corrupto.id))
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(res_bad.status(), StatusCode::BAD_REQUEST);
    let count_before: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM clientes")
        .fetch_one(&state.pool())
        .await
        .expect("conteo");
    assert_eq!(count_before, 2);

    // Restaurar backup sano debe dejar 1 cliente y crear copia PRE_RESTORE.
    let res_restore = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/backups/{}/restaurar", bkp_ok.id))
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("respuesta");
    let status = res_restore.status();
    let body = res_restore
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    assert_eq!(
        status,
        StatusCode::OK,
        "restore error: {}",
        String::from_utf8_lossy(&body)
    );
    let parsed: ResultadoRestauracion = serde_json::from_slice(&body).expect("json restore");
    assert!(parsed.backup_emergencia_id > 0);
    assert_eq!(parsed.schema_version, "0003");
    assert!(!state.is_maintenance());

    let active_pool = state.pool();
    let count_after: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM clientes")
        .fetch_one(&active_pool)
        .await
        .expect("conteo tras restore");
    assert_eq!(count_after, 1);

    // El historial de backups debe conservar tanto el backup restaurado como la copia PRE_RESTORE.
    let preserved_types: Vec<String> =
        sqlx::query_scalar("SELECT tipo FROM registros_backup ORDER BY id ASC")
            .fetch_all(&active_pool)
            .await
            .expect("historial backups");
    assert!(preserved_types.iter().any(|t| t == "PRE_RESTORE"));
    assert!(preserved_types.len() >= 3);

    // Verificar que la copia PRE_RESTORE tiene los 2 clientes originales.
    let backups_dir = dir.join("backups");
    let pre_restore_file = fs::read_dir(&backups_dir)
        .expect("dir backups")
        .filter_map(Result::ok)
        .find(|e| e.file_name().to_string_lossy().contains("pre-restore"))
        .expect("archivo pre-restore");
    let pre_url = format!(
        "sqlite://{}",
        pre_restore_file.path().to_string_lossy().replace('\\', "/")
    );
    let pre_pool = init_pool(&pre_url).await.expect("abrir pre-restore");
    let count_pre: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM clientes")
        .fetch_one(&pre_pool)
        .await
        .expect("conteo pre-restore");
    assert_eq!(count_pre, 2);

    pre_pool.close().await;
    active_pool.close().await;
    let _ = fs::remove_dir_all(&dir);
}

#[tokio::test]
async fn retencion_rotativa_conserva_diarios_y_protege_especiales() {
    let dir = temp_dir("rotacion");
    let db_path = dir.join("pedemonte.db");
    let db_url = format!("sqlite://{}", db_path.to_string_lossy().replace('\\', "/"));
    let pool = init_pool(&db_url).await.expect("pool inicial");

    let backups_dir = dir.join("backups");
    fs::create_dir_all(&backups_dir).expect("dir backups");

    // 25 backups diarios en distintas fechas + 1 PRE_UPDATE antiguo.
    for day in 0..25_i64 {
        let f = backups_dir.join(format!("diario-{day:02}.db"));
        fs::write(&f, b"ok").expect("write");
        sqlx::query(
            "INSERT INTO registros_backup (ruta_archivo, tamano_bytes, sha256, version_esquema, tipo, estado, detalle_error, fecha_hora)
             VALUES (?, 2, 'abc', '0003', 'AUTOMATICO_DIARIO', 'OK', NULL, datetime('2026-12-22T12:00:00Z', printf('-%d days', ?)))",
        )
        .bind(f.to_string_lossy().into_owned())
        .bind(day)
        .execute(&pool)
        .await
        .expect("insert diario");
    }

    let special = backups_dir.join("pre-update.db");
    fs::write(&special, b"ok").expect("write");
    sqlx::query(
        "INSERT INTO registros_backup (ruta_archivo, tamano_bytes, sha256, version_esquema, tipo, estado, detalle_error, fecha_hora)
         VALUES (?, 2, 'abc', '0002', 'PRE_UPDATE', 'OK', NULL, '2025-01-01T10:00:00Z')",
    )
    .bind(special.to_string_lossy().into_owned())
    .execute(&pool)
    .await
    .expect("insert pre-update");

    let removed = rotar_backups_antiguos(&pool).await.expect("rotacion");
    assert!(removed > 0);

    let pre_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM registros_backup WHERE tipo = 'PRE_UPDATE'")
            .fetch_one(&pool)
            .await
            .expect("conteo pre-update");
    assert_eq!(pre_count, 1);
    assert!(special.exists());

    let daily_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM registros_backup WHERE tipo = 'AUTOMATICO_DIARIO'",
    )
    .fetch_one(&pool)
    .await
    .expect("conteo diarios");
    assert!((14..=22).contains(&daily_count));

    pool.close().await;
    let _ = fs::remove_dir_all(&dir);
}

#[tokio::test]
async fn descubrimiento_lan_udp_y_actualizaciones_locales() {
    let dir = temp_dir("lan-updates");
    let updates_dir = dir.join("updates");
    fs::create_dir_all(&updates_dir).expect("updates dir");
    fs::write(
        updates_dir.join("latest.json"),
        r#"{"version":"0.2.0","notes":"Mejoras de prueba"}"#,
    )
    .expect("latest.json");

    let udp_addr =
        iniciar_descubrimiento_lan(IpAddr::V4(Ipv4Addr::LOCALHOST), 0, 3030, "0003".to_owned())
            .await
            .expect("udp listener");

    let client = UdpSocket::bind(SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), 0))
        .await
        .expect("udp client");
    client
        .send_to(DISCOVERY_MAGIC, udp_addr)
        .await
        .expect("send discover");
    let mut buf = [0_u8; 512];
    let (len, _) = tokio::time::timeout(Duration::from_secs(2), client.recv_from(&mut buf))
        .await
        .expect("no timeout")
        .expect("recv");
    let info: LanDiscoveryInfo = serde_json::from_slice(&buf[..len]).expect("json info");
    assert_eq!(info.service, "pedemonte-server");
    assert_eq!(info.http_port, 3030);
    assert_eq!(info.schema_version, "0003");

    let pool = init_pool("sqlite::memory:").await.expect("pool memoria");
    let app = build_router(AppState::with_paths(
        pool.clone(),
        "sqlite::memory:".to_owned(),
        dir.clone(),
    ));

    let ok_res = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/updates/latest.json")
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(ok_res.status(), StatusCode::OK);

    let traversal_res = app
        .oneshot(
            Request::builder()
                .uri("/updates/..%2Fsecret.txt")
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(traversal_res.status(), StatusCode::BAD_REQUEST);

    pool.close().await;
    let _ = fs::remove_dir_all(&dir);
}

#[tokio::test]
async fn eliminar_backups_seleccionados_protege_ultimo_valido() {
    let dir = temp_dir("eliminar");
    let db_path = dir.join("pedemonte.db");
    let db_url = format!("sqlite://{}", db_path.to_string_lossy().replace('\\', "/"));
    let pool = init_pool(&db_url).await.expect("pool inicial");

    let b1 = crear_backup(&pool, &dir, "MANUAL").await.expect("bkp 1");
    let b2 = crear_backup(&pool, &dir, "MANUAL").await.expect("bkp 2");

    let app = build_router(AppState::with_paths(pool.clone(), db_url, dir.clone()));

    // Intentar borrar todos los backups validos debe rechazarse con 400.
    let res_all = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/backups/eliminar")
                .header("Content-Type", "application/json")
                .body(Body::from(
                    serde_json::json!({ "ids": [b1.id, b2.id] }).to_string(),
                ))
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(res_all.status(), StatusCode::BAD_REQUEST);
    assert!(std::path::Path::new(&b1.ruta_archivo).exists());
    assert!(std::path::Path::new(&b2.ruta_archivo).exists());

    // Borrar solo 1 de los 2 validos debe funcionar y eliminar archivo del disco.
    let res_one = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/backups/eliminar")
                .header("Content-Type", "application/json")
                .body(Body::from(
                    serde_json::json!({ "ids": [b1.id] }).to_string(),
                ))
                .expect("request"),
        )
        .await
        .expect("respuesta");
    assert_eq!(res_one.status(), StatusCode::OK);
    assert!(!std::path::Path::new(&b1.ruta_archivo).exists());
    assert!(std::path::Path::new(&b2.ruta_archivo).exists());

    let remaining: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM registros_backup")
        .fetch_one(&pool)
        .await
        .expect("conteo");
    assert_eq!(remaining, 1);

    pool.close().await;
    let _ = fs::remove_dir_all(&dir);
}
