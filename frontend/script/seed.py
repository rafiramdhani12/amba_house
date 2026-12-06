import os
import random
import bcrypt
import psycopg2
import requests
from dotenv import load_dotenv
from faker import Faker

# Muat .env atau .env.local dari Next.js
load_dotenv(".env.local")
load_dotenv(".env")

DATABASE_URL = os.getenv("DATABASE_URL","postgresql://postgres:ambatukam@localhost:5432/house_db")
FASTAPI_URL = os.getenv("FASTAPI_URL", "http://127.0.0.1:8000")
TOTAL_RECORDS = 100
DEFAULT_PASSWORD = "password123"

fake = Faker("id_ID")

TITLE_TEMPLATES = [
    "Rumah Minimalis {floors} Lantai Siap Huni di {district}",
    "Hunian Nyaman Cluster Asri Dekat Akses Tol {district}",
    "Rumah Modern Bebas Banjir Strategis di {district}",
    "Dijual Cepat Rumah Keluarga Terawat Area {district}",
    "Rumah Cantik Konsep Scandinavian di {district}",
    "Hunian Eksklusif Lingkungan Tenang {district}",
]

LISTRIK_OPTIONS = [900, 1300, 2200, 3500, 4400, 5500, 6600]


def get_table_columns(cur, table_name: str) -> set[str]:
    cur.execute(
        """
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = %s
        """,
        (table_name,),
    )
    return {row[0] for row in cur.fetchall()}


def generate_house_specs(cities: list[str], districts_by_city: dict, certificates: list[str]) -> dict:
    city = random.choice(cities)
    district = random.choice(districts_by_city[city])

    # Buat variasi segmen: 45% rumah kecil/menengah bawah, 35% menengah, 20% besar/mewah
    tier = random.choices(["economy", "mid", "luxury"], weights=[45, 35, 20])[0]

    if tier == "economy":
        land_size = random.randint(60, 105)
        building_size = random.randint(45, min(land_size + 20, 95))
        bedrooms = random.randint(2, 3)
        bathrooms = random.randint(1, 2)
        floors = 1
        maid_bed = 0
        maid_bath = 0
    elif tier == "mid":
        land_size = random.randint(110, 200)
        building_size = random.randint(90, 180)
        bedrooms = random.randint(3, 4)
        bathrooms = random.randint(2, 3)
        floors = random.choice([1, 2])
        maid_bed = random.choice([0, 1])
        maid_bath = 1 if maid_bed > 0 else 0
    else:
        land_size = random.randint(220, 500)
        building_size = random.randint(200, 450)
        bedrooms = random.randint(4, 6)
        bathrooms = random.randint(3, 5)
        floors = random.choice([2, 3])
        maid_bed = random.randint(1, 2)
        maid_bath = random.randint(1, 2)

    title_tpl = random.choice(TITLE_TEMPLATES)
    title = title_tpl.format(floors=floors, district=district.title())

    return {
        "title": title,
        "city": city,
        "district": district,
        "land_size_m2": land_size,
        "building_size_m2": building_size,
        "bedrooms": bedrooms,
        "bathrooms": bathrooms,
        "maid_bedrooms": maid_bed,
        "maid_bathrooms": maid_bath,
        "floors": floors,
        "electricity_va": random.choice(LISTRIK_OPTIONS),
        "certificate": random.choice(certificates) if certificates else "shm",
    }


def main():
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL tidak ditemukan di .env atau .env.local")

    print(f"1. Mengambil opsi lokasi & sertifikat dari {FASTAPI_URL}/options ...")
    opt_res = requests.get(f"{FASTAPI_URL}/options", timeout=10)
    opt_res.raise_for_status()
    options = opt_res.json()

    cities = options.get("cities", [])
    districts_by_city = options.get("districts_by_city", {})
    certificates = options.get("certificates", [])

    if not cities:
        raise RuntimeError("Daftar kota kosong dari FastAPI /options")

    # Hash password sekali di awal agar proses seeding 100 user cepat
    hashed_pw = bcrypt.hashpw(DEFAULT_PASSWORD.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    conn = psycopg2.connect(DATABASE_URL)
    cur = conn.cursor()

    # Deteksi otomatis penamaan kolom Drizzle (camelCase vs snake_case)
    user_cols = get_table_columns(cur, "users")
    house_cols = get_table_columns(cur, "houses")

    pw_col = "password" if "password" in user_cols else "password_hash"
    user_id_col = '"userId"' if "userId" in house_cols else "user_id"

    print(f"2. Mulai menyuntikkan {TOTAL_RECORDS} user & {TOTAL_RECORDS} data rumah...")
    inserted_count = 0

    try:
        for i in range(1, TOTAL_RECORDS + 1):
            full_name = fake.name()
            email = f"seller{i}_{fake.user_name()}@example.com".lower()

            # Insert user baru
            cur.execute(
                f"""
                INSERT INTO users (name, email, {pw_col})
                VALUES (%s, %s, %s)
                RETURNING id
                """,
                (full_name, email, hashed_pw),
            )
            new_user_id = cur.fetchone()[0]

            # Generate spesifikasi rumah & prediksi harga via FastAPI
            specs = generate_house_specs(cities, districts_by_city, certificates)
            ml_payload = {k: v for k, v in specs.items() if k != "title"}

            pred_res = requests.post(f"{FASTAPI_URL}/predict", json=ml_payload, timeout=10)
            pred_res.raise_for_status()
            pred = pred_res.json()

            low_rp = pred["price_range_rp"]["low_rp"]
            high_rp = pred["price_range_rp"]["high_rp"]
            estimated_rp = pred["estimated_price_rp"]
            segment = pred["market_segment"]
            resolved_city = pred["resolved_location"]["city"]
            resolved_district = pred["resolved_location"]["district"]

            # Pilih harga jual acak di dalam batas wajar model, dibulatkan ke jutaan
            raw_price = random.randint(low_rp, high_rp)
            user_price = max(low_rp, min(high_rp, round(raw_price, -6)))

            # Insert data rumah ke PostgreSQL
            cur.execute(
                f"""
                INSERT INTO houses (
                    title, city, district, land_size_m2, building_size_m2,
                    bedrooms, bathrooms, maid_bedrooms, maid_bathrooms,
                    floors, electricity_va, certificate,
                    price, predicted_price, market_segment, images, {user_id_col}
                )
                VALUES (
                    %s, %s, %s, %s, %s,
                    %s, %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s, %s::text[], %s
                )
                """,
                (
                    specs["title"],
                    resolved_city,
                    resolved_district,
                    specs["land_size_m2"],
                    specs["building_size_m2"],
                    specs["bedrooms"],
                    specs["bathrooms"],
                    specs["maid_bedrooms"],
                    specs["maid_bathrooms"],
                    specs["floors"],
                    specs["electricity_va"],
                    specs["certificate"],
                    user_price,
                    estimated_rp,
                    segment,
                    [],  # Kosongkan agar memakai fallback card UI tanpa gambar 404
                    new_user_id,
                ),
            )

            inserted_count += 1
            if i % 10 == 0:
                print(f"   Progress: {i}/{TOTAL_RECORDS} data berhasil diproses...")

        conn.commit()
        print(f"\nSelesai! {inserted_count} user dan {inserted_count} rumah berhasil masuk ke database.")
        print(f"Semua akun dummy bisa login menggunakan password: {DEFAULT_PASSWORD}")

    except Exception as e:
        conn.rollback()
        print(f"\nTerjadi error, seluruh transaksi dibatalkan (rollback): {e}")
        raise
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    main()