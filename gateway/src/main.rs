use axum::{
    body::Body,
    extract::State,
    http::{header, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde_json::{json, Value};
use std::{env, sync::Arc, time::{SystemTime, UNIX_EPOCH}};
use tower_http::cors::{Any, CorsLayer};

struct AppState {
    client: reqwest::Client,
    engine_url: String,
    api_key: String,
}

fn check_auth(headers: &HeaderMap, expected: &str) -> bool {
    match headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) {
        Some(val) => val.trim_start_matches("Bearer ").trim() == expected,
        None => false,
    }
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok", "service": "Canvil Gateway" }))
}

async fn list_models(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> impl IntoResponse {
    if !check_auth(&headers, &state.api_key) {
        return (StatusCode::UNAUTHORIZED, Json(json!({ "error": "Invalid Canvil API key" }))).into_response();
    }
    let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
    Json(json!({
        "object": "list",
        "data": [
            { "id": "CM 1.0 Code", "object": "model", "created": now, "owned_by": "Canvil AI" },
            { "id": "CM 1.0",      "object": "model", "created": now, "owned_by": "Canvil AI" },
            { "id": "CM 2.0 Code", "object": "model", "created": now, "owned_by": "Canvil AI" }
        ]
    })).into_response()
}

async fn chat_completions(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(payload): Json<Value>,
) -> impl IntoResponse {
    if !check_auth(&headers, &state.api_key) {
        return (StatusCode::UNAUTHORIZED, Json(json!({ "error": "Invalid Canvil API key" }))).into_response();
    }

    let url = format!("{}/v1/chat/completions", state.engine_url);
    let upstream = match state.client.post(&url).json(&payload).send().await {
        Ok(res) => res,
        Err(err) => {
            return (
                StatusCode::BAD_GATEWAY,
                Json(json!({ "error": format!("Canvil engine unreachable: {}", err) })),
            ).into_response();
        }
    };

    let status = StatusCode::from_u16(upstream.status().as_u16()).unwrap_or(StatusCode::OK);
    let content_type = upstream
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/json")
        .to_string();

    let body = Body::from_stream(upstream.bytes_stream());
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, content_type)
        .body(body)
        .unwrap()
}

#[tokio::main]
async fn main() {
    let port = env::var("CANVIL_PORT").unwrap_or_else(|_| "8000".to_string());
    let engine_url = env::var("CANVIL_ENGINE_URL").unwrap_or_else(|_| "http://127.0.0.1:8001".to_string());
    let api_key = env::var("CANVIL_API_KEY").unwrap_or_else(|_| "canvil-local-secret".to_string());

    let state = Arc::new(AppState {
        client: reqwest::Client::new(),
        engine_url,
        api_key,
    });

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers(Any);

    let app = Router::new()
        .route("/health", get(health))
        .route("/v1/models", get(list_models))
        .route("/v1/chat/completions", post(chat_completions))
        .layer(cors)
        .with_state(state);

    let addr = format!("0.0.0.0:{}", port);
    println!("Canvil Rust Gateway listening on http://{}", addr);
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
