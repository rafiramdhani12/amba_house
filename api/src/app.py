
import streamlit as st
import requests

# Konfigurasi API Backend
API_URL = "http://127.0.0.1:8000"

LISTRIK_OPTIONS = [
    450, 900, 1300, 2200, 3500, 4400, 5500,
    6600, 7700, 10000, 11000, 13200, 16500
]

# Konfigurasi Halaman
st.set_page_config(
    page_title="AI Prediksi Harga Rumah",
    page_icon="🤖",
    layout="centered"
)


# Fetch opsi dari FastAPI
@st.cache_data(ttl=300)
def get_options():
    try:
        res = requests.get(f"{API_URL}/options", timeout=10)
        if res.status_code == 200:
            return res.json()
    except requests.exceptions.RequestException:
        return None

    return None


# Header Aplikasi
st.title("🤖 AI Prediksi Harga Properti")

st.markdown(
    "Aplikasi implementasi Machine Learning untuk mengestimasi "
    "harga wajar rumah di Jabodetabek berdasarkan spesifikasi properti."
)

st.divider()

opts = get_options()

if not opts:
    st.error(
        "⚠️ Gagal terhubung ke Backend AI (FastAPI). "
        "Pastikan server uvicorn sudah berjalan di port 8000."
    )
    st.stop()


# --- FORM INPUT ---

st.subheader("📍 Lokasi")

col1, col2 = st.columns(2)

with col1:
    city = st.selectbox(
        "Kota",
        options=opts["cities"]
    )

with col2:
    districts = opts["districts_by_city"].get(city, [])

    district = st.selectbox(
        "Kecamatan",
        options=districts
    )


st.subheader("🏠 Spesifikasi Bangunan")

col3, col4 = st.columns(2)

with col3:
    land_size = st.number_input(
        "Luas Tanah (m²)",
        min_value=1.0,
        value=120.0,
        step=1.0
    )

with col4:
    building_size = st.number_input(
        "Luas Bangunan (m²)",
        min_value=1.0,
        value=90.0,
        step=1.0
    )


col5, col6 = st.columns(2)

with col5:
    bedrooms = st.number_input(
        "Kamar Tidur",
        min_value=1,
        max_value=20,
        value=3,
        step=1
    )

with col6:
    bathrooms = st.number_input(
        "Kamar Mandi",
        min_value=1,
        max_value=20,
        value=2,
        step=1
    )


# Fitur tambahan kamar maid
st.caption("Informasi kamar tambahan (opsional)")

col7, col8 = st.columns(2)

with col7:
    unknown_maid_bedrooms = st.checkbox(
        "Tidak tahu jumlah kamar maid",
        value=False
    )

    if not unknown_maid_bedrooms:
        maid_bedrooms = st.number_input(
            "Kamar Tidur Maid",
            min_value=0,
            max_value=10,
            value=0,
            step=1
        )

with col8:
    unknown_maid_bathrooms = st.checkbox(
        "Tidak tahu jumlah kamar mandi maid",
        value=False
    )

    if not unknown_maid_bathrooms:
        maid_bathrooms = st.number_input(
            "Kamar Mandi Maid",
            min_value=0,
            max_value=10,
            value=0,
            step=1
        )


st.subheader("📝 Legalitas & Utilitas")

col9, col10 = st.columns(2)

with col9:
    electricity = st.selectbox(
        "Daya Listrik (VA)",
        options=["Tidak Tahu"] + LISTRIK_OPTIONS
    )

with col10:
    cert_options = [
        c for c in opts["certificate"]
        if c != "unknown"
    ]

    certificate = st.selectbox(
        "Sertifikat",
        options=["Tidak Tahu"] + cert_options
    )


st.write("")


# --- TOMBOL PREDIKSI ---

if st.button(
    "✨ Analisis & Prediksi Harga",
    type="primary",
    use_container_width=True
):

    with st.spinner("AI sedang memproses data..."):

        # Payload utama
        payload = {
            "city": city,
            "district": district,
            "land_size_m2": land_size,
            "building_size_m2": building_size,
            "bedrooms": bedrooms,
            "bathrooms": bathrooms,
        }

        # Fitur maid
        if not unknown_maid_bedrooms:
            payload["maid_bedrooms"] = maid_bedrooms

        if not unknown_maid_bathrooms:
            payload["maid_bathrooms"] = maid_bathrooms

        # Fitur opsional lainnya
        if electricity != "Tidak Tahu":
            payload["electricity_va"] = float(electricity)

        if certificate != "Tidak Tahu":
            payload["certificate"] = certificate


        # Tembak API
        try:
            response = requests.post(
                f"{API_URL}/predict",
                json=payload,
                timeout=30
            )

            data = response.json()

            if response.status_code == 200:

                st.success("Analisis berhasil!")

                # Tampilan hasil
                st.markdown("### 📊 Hasil Prediksi AI")

                segment_colors = {
                    "Economy": "green",
                    "Mid Class": "blue",
                    "High-End": "orange"
                }

                color = segment_colors.get(
                    data["segment"],
                    "gray"
                )

                st.markdown(
                    f"**Segmentasi Pasar:** "
                    f":{color}[**{data['segment']}**]"
                )

                # Estimasi harga
                st.metric(
                    label="Estimasi Harga Wajar",
                    value=data["price_text"]
                )

                # Rentang harga
                st.info(
                    f"**Rentang Harga Pasar:**\n"
                    f"{data['range_text']}"
                )

                # Harga per meter
                price_per_m2_format = (
                    f"Rp {data['price_per_m2']:,.0f}"
                    .replace(",", ".")
                )

                st.caption(
                    f"💡 Estimasi harga per m² bangunan: "
                    f"{price_per_m2_format}"
                )

            else:
                err_msg = data.get(
                    "detail",
                    "Terjadi kesalahan"
                )

                st.error(f"Gagal memprediksi: {err_msg}")

        except requests.exceptions.ConnectionError:
            st.error(
                "Koneksi terputus. "
                "Pastikan FastAPI sedang menyala."
            )

        except requests.exceptions.Timeout:
            st.error(
                "Request timeout. Backend membutuhkan waktu terlalu lama."
            )

        except requests.exceptions.RequestException as e:
            st.error(f"Terjadi kesalahan koneksi: {e}")