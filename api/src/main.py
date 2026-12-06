from pathlib import Path
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Cari file model di folder src/ atau folder root api/
_BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = (
    _BASE_DIR / "house_price_model.joblib"
    if (_BASE_DIR / "house_price_model.joblib").exists()
    else _BASE_DIR.parent / "house_price_model.joblib"
)

bundle = joblib.load(MODEL_PATH)

model = bundle["model"]
FEATURES_NUM: list[str] = bundle["features_num"]
FEATURES_CAT: list[str] = bundle["features_cat"]
FEATURES_TE: list[str] = bundle["features_te"]
ALL_FEATURES: list[str] = FEATURES_NUM + FEATURES_CAT + FEATURES_TE

DISTRICTS_BY_CITY: dict[str, list[str]] = bundle["districts_by_city"]
DISTRICT_CENTROID: dict[str, dict[str, float]] = bundle["district_centroid"]
DISTRICT_CENTROID_LOWER: dict[str, dict[str, float]] = {
    k.strip().lower(): v for k, v in DISTRICT_CENTROID.items()
}
CITY_CENTROID: dict[str, dict[str, float]] = bundle.get("city_centroid", {})
CHOICES: dict[str, list[str]] = bundle["choices"]

CLUSTER_FEATURES: list[str] = bundle["cluster_features"]
scaler = bundle["scaler"]
kmeans = bundle["kmeans"]
SEGMENT_NAMES: dict = bundle["segment_names"]
RESID_Q: dict = bundle["resid_q"]

app = FastAPI(title="Jabodetabek House Price Prediction API", version="2.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HouseIn(BaseModel):
    city: str
    district: str
    land_size_m2: float = Field(gt=0, le=10000)
    building_size_m2: float = Field(gt=0, le=10000)
    bedrooms: int = Field(ge=1, le=10)
    bathrooms: int = Field(ge=1, le=10)
    maid_bedrooms: Optional[int] = Field(None, ge=0, le=10)
    maid_bathrooms: Optional[int] = Field(None, ge=0, le=10)
    floors: Optional[float] = Field(None, ge=1, le=10)
    electricity_va: Optional[float] = Field(None, ge=450, le=100000)
    certificate: Optional[str] = None


def normalize_location(city_raw: str, district_raw: str) -> tuple[str, str]:
    city_map = {k.strip().lower(): k for k in DISTRICTS_BY_CITY.keys()}
    city_key = city_map.get(city_raw.strip().lower())

    if not city_key:
        raise HTTPException(
            status_code=422,
            detail=f"Kota '{city_raw}' tidak dikenali. Pilihan valid: {sorted(DISTRICTS_BY_CITY.keys())}",
        )

    valid_districts = DISTRICTS_BY_CITY[city_key]
    district_map = {d.strip().lower(): d for d in valid_districts}
    district_key = district_map.get(district_raw.strip().lower())

    if not district_key:
        raise HTTPException(
            status_code=422,
            detail=f"Kecamatan '{district_raw}' tidak ditemukan di {city_key}. Pilihan valid: {valid_districts}",
        )

    return city_key, district_key


def normalize_certificate(cert_raw: Optional[str]) -> str:
    valid_certs = CHOICES.get("certificate", [])
    cert_map = {c.strip().lower(): c for c in valid_certs}
    unknown_val = cert_map.get("unknown", "unknown")

    if not cert_raw or not cert_raw.strip():
        return unknown_val

    return cert_map.get(cert_raw.strip().lower(), unknown_val)


def build_feature_frame(payload: HouseIn) -> tuple[pd.DataFrame, str, str]:
    city, district = normalize_location(payload.city, payload.district)
    certificate = normalize_certificate(payload.certificate)
    city_district = f"{city}|{district}"

    coords = (
        DISTRICT_CENTROID.get(city_district)
        or DISTRICT_CENTROID_LOWER.get(city_district.lower())
        or CITY_CENTROID.get(city)
        or {}
    )
    lat = coords.get("lat", np.nan)
    long = coords.get("long", np.nan)

    maid_bed = float(payload.maid_bedrooms) if payload.maid_bedrooms is not None else 0.0
    maid_bath = float(payload.maid_bathrooms) if payload.maid_bathrooms is not None else 0.0

    base_values: dict[str, object] = {
        "land_size_m2": float(payload.land_size_m2),
        "building_size_m2": float(payload.building_size_m2),
        "log_land": float(np.log(payload.land_size_m2)),
        "log_building": float(np.log(payload.building_size_m2)),
        "building_to_land_ratio": float(payload.building_size_m2 / payload.land_size_m2),
        "bedrooms": float(payload.bedrooms),
        "bathrooms": float(payload.bathrooms),
        "maid_bedrooms": float(payload.maid_bedrooms) if payload.maid_bedrooms is not None else np.nan,
        "maid_bathrooms": float(payload.maid_bathrooms) if payload.maid_bathrooms is not None else np.nan,
        "total_bedrooms": float(payload.bedrooms) + maid_bed,
        "total_bathrooms": float(payload.bathrooms) + maid_bath,
        "floors": float(payload.floors) if payload.floors is not None else np.nan,
        "electricity_va": float(payload.electricity_va) if payload.electricity_va is not None else np.nan,
        "lat": float(lat) if not pd.isna(lat) else np.nan,
        "long": float(long) if not pd.isna(long) else np.nan,
        "age_missing": 1.0,
        "city": city,
        "district": district,
        "certificate": certificate,
        "city_district": city_district,
    }

    row: dict[str, object] = {}
    for col in FEATURES_NUM:
        if col in base_values:
            row[col] = base_values[col]
        elif col.startswith("has_"):
            row[col] = 0.0
        else:
            row[col] = np.nan

    for col in FEATURES_CAT + FEATURES_TE:
        if col in base_values:
            row[col] = base_values[col]
        else:
            valid_choices = CHOICES.get(col, [])
            unknown_choice = next(
                (c for c in valid_choices if c.strip().lower() == "unknown"),
                "unknown",
            )
            row[col] = unknown_choice

    df_row = pd.DataFrame([row])[ALL_FEATURES]
    return df_row, city, district


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "model_path": str(MODEL_PATH),
        "sklearn_version": bundle.get("sklearn_version"),
        "metrics_test": bundle.get("metrics_test"),
    }


@app.get("/debug/features")
def debug_features():
    return {
        "features_num": FEATURES_NUM,
        "features_cat": FEATURES_CAT,
        "features_te": FEATURES_TE,
        "cluster_features": CLUSTER_FEATURES,
    }


@app.get("/options")
def get_form_options():
    return {
        "cities": sorted(DISTRICTS_BY_CITY.keys()),
        "districts_by_city": DISTRICTS_BY_CITY,
        "certificates": [
            c for c in CHOICES.get("certificate", []) if c.strip().lower() != "unknown"
        ],
    }


@app.post("/predict")
def predict_price(payload: HouseIn):
    X_row, city, district = build_feature_frame(payload)

    log_price = float(model.predict(X_row)[0])
    estimated_price_rp = round(float(np.exp(log_price)))
    price_per_m2_rp = round(estimated_price_rp / payload.building_size_m2)

    # Hitung fitur clustering langsung dari payload & hasil prediksi
    log_building = float(np.log(payload.building_size_m2))
    log_price_per_m2 = log_price - log_building

    cluster_val_map = {
        "log_price": log_price,
        "log_price_per_m2": log_price_per_m2,
        "log_building": log_building,
        "building_size_m2": float(payload.building_size_m2),
        "price_per_m2": float(price_per_m2_rp),
    }
    cluster_row = [[cluster_val_map[col] for col in CLUSTER_FEATURES]]
    cluster_input = pd.DataFrame(cluster_row, columns=CLUSTER_FEATURES)

    cluster_id = int(kmeans.predict(scaler.transform(cluster_input))[0])
    segment = (
        SEGMENT_NAMES.get(cluster_id)
        or SEGMENT_NAMES.get(str(cluster_id))
        or "Mid Class"
    )

    q_bounds = RESID_Q.get(segment, (-0.15, 0.15))
    if isinstance(q_bounds, dict):
        q_low = float(q_bounds.get("low", -0.15))
        q_high = float(q_bounds.get("high", 0.15))
    else:
        q_low, q_high = float(q_bounds[0]), float(q_bounds[1])

    low_rp = round(float(np.exp(log_price + q_low)))
    high_rp = round(float(np.exp(log_price + q_high)))

    return {
        "estimated_price_rp": estimated_price_rp,
        "price_range_rp": {
            "low_rp": low_rp,
            "high_rp": high_rp,
        },
        "price_per_m2_rp": price_per_m2_rp,
        "market_segment": segment,
        "resolved_location": {
            "city": city,
            "district": district,
        },
    }