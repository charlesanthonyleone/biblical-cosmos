#!/usr/bin/env python3
import math
import os
import json
import urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates, gaussian_filter

OUT_DIR = "/workspace/biblical-cosmos/public/textures"
RAW_DIR = "/workspace/biblical-cosmos/scripts/raw"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(RAW_DIR, exist_ok=True)

URLS = {
    "color": "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg",
    "spec": "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_specular_2048.jpg",
    "elev": "https://raw.githubusercontent.com/turban/webgl-earth/master/images/elev_bump_4k.jpg",
}

for name, url in URLS.items():
    dest = os.path.join(RAW_DIR, f"{name}.jpg")
    if not os.path.exists(dest):
        print(f"Downloading {name}...")
        urllib.request.urlretrieve(url, dest)

# Center: Jerusalem (31.7683 N, 35.2137 E)
PHI0 = math.radians(31.7683)
LAM0 = math.radians(35.2137)
# Angular radius covered by the Earth disc (0 to 155 degrees, leaving outer ring as cosmic Ocean / Circle of Earth)
MAX_ANGLE_DEG = 160.0
MAX_C = math.radians(MAX_ANGLE_DEG)

def load_rgb(path):
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float32) / 255.0

def load_gray(path):
    return np.asarray(Image.open(path).convert("L"), dtype=np.float32) / 255.0

color_eq = load_rgb(os.path.join(RAW_DIR, "color.jpg"))
spec_eq = load_gray(os.path.join(RAW_DIR, "spec.jpg"))
elev_eq = load_gray(os.path.join(RAW_DIR, "elev.jpg"))

def sample_equirect(arr, lat, lon, order=1):
    # lat in [-pi/2, pi/2], lon in [-pi, pi]
    H, W = arr.shape[:2]
    y = (0.5 - lat / math.pi) * (H - 1)
    x = ((lon + math.pi) / (2.0 * math.pi)) * (W - 1)
    x = np.mod(x, W - 1)
    y = np.clip(y, 0, H - 1)
    if arr.ndim == 2:
        return map_coordinates(arr, [y, x], order=order, mode="wrap")
    else:
        out = np.zeros(lat.shape + (arr.shape[2],), dtype=np.float32)
        for c in range(arr.shape[2]):
            out[..., c] = map_coordinates(arr[..., c], [y, x], order=order, mode="wrap")
        return out

def project_grid(size):
    # UV coordinates: u in [-1, 1] (east-west), v in [-1, 1] (north at top: v = -1 -> y_img = 0)
    lin = np.linspace(-1.0, 1.0, size, dtype=np.float32)
    xx, yy = np.meshgrid(lin, -lin)  # yy positive = North
    rho = np.sqrt(xx * xx + yy * yy)
    c = np.clip(rho, 0.0, 1.0) * MAX_C
    sin_c = np.sin(c)
    cos_c = np.cos(c)
    safe_rho = np.where(rho < 1e-6, 1.0, rho)

    lat = np.arcsin(np.clip(cos_c * math.sin(PHI0) + (yy * sin_c * math.cos(PHI0)) / safe_rho, -1.0, 1.0))
    lon = LAM0 + np.arctan2(xx * sin_c, safe_rho * math.cos(PHI0) * cos_c - yy * math.sin(PHI0) * sin_c)
    lon = (lon + math.pi) % (2.0 * math.pi) - math.pi
    return xx, yy, rho, lat, lon

def latlon_to_disc(lat_deg, lon_deg, radius=10.0):
    phi = math.radians(lat_deg)
    lam = math.radians(lon_deg)
    cos_c = math.sin(PHI0)*math.sin(phi) + math.cos(PHI0)*math.cos(phi)*math.cos(lam - LAM0)
    cos_c = max(-1.0, min(1.0, cos_c))
    c = math.acos(cos_c)
    if c < 1e-6:
        return (0.0, 0.0)
    k = (c / MAX_C) / math.sin(c)
    x = k * math.cos(phi) * math.sin(lam - LAM0)
    y_north = k * (math.cos(PHI0)*math.sin(phi) - math.sin(PHI0)*math.cos(phi)*math.cos(lam - LAM0))
    # In Three.js XZ plane: +X is East, -Z is North (so z = -y_north)
    return (round(x * radius, 4), round(-y_north * radius, 4))

print("Reprojecting 2048x2048 Jerusalem-centered azimuthal albedo...")
SIZE = 2048
xx, yy, rho, lat, lon = project_grid(SIZE)
albedo = sample_equirect(color_eq, lat, lon, order=1)
water = sample_equirect(spec_eq, lat, lon, order=1)
elev = sample_equirect(elev_eq, lat, lon, order=1)

# Clean water mask (spec > 0.35 is ocean/water)
water_mask = np.clip((water - 0.25) / 0.35, 0.0, 1.0)
# Outer rim ocean: smoothly blend rho > 0.90 into deep primordial encircling ocean (Oceanus / Yam)
outer_ocean = np.clip((rho - 0.89) / 0.06, 0.0, 1.0)
water_mask = np.maximum(water_mask, outer_ocean)

# Enhance coastal bathymetry & rich museum cartography colors
# Blur land mask to create shallow turquoise coastal glow
land_mask = 1.0 - water_mask
coast_glow = gaussian_filter(land_mask, sigma=14.0) * water_mask
coast_tight = gaussian_filter(land_mask, sigma=3.5) * water_mask

# Deep sapphire ocean palette
deep_sea = np.array([0.035, 0.095, 0.195], dtype=np.float32)
mid_sea = np.array([0.065, 0.185, 0.315], dtype=np.float32)
shallow_sea = np.array([0.13, 0.34, 0.44], dtype=np.float32)

ocean_col = (
    deep_sea[None, None, :] * (1.0 - coast_glow[..., None])
    + mid_sea[None, None, :] * coast_glow[..., None]
)
ocean_col = ocean_col * (1.0 - 0.65 * coast_tight[..., None]) + shallow_sea[None, None, :] * (0.65 * coast_tight[..., None])

# Enhance land relief with subtle hillshade from elev
gy, gx = np.gradient(gaussian_filter(elev, sigma=1.2))
# Light from NW
shade = np.clip(1.0 + (-gx * 16.0 + gy * 16.0), 0.68, 1.32)

# Warm antique-natural land grading: boost richness, warm deserts, emerald fertile crescent, snowy peaks
land_col = albedo.copy()
# Slight saturation & warmth boost
lum = 0.299 * land_col[..., 0] + 0.587 * land_col[..., 1] + 0.114 * land_col[..., 2]
land_col = np.clip(lum[..., None] + (land_col - lum[..., None]) * 1.28, 0.0, 1.0)
land_col[..., 0] = np.clip(land_col[..., 0] * 1.07 + 0.02, 0.0, 1.0)
land_col[..., 1] = np.clip(land_col[..., 1] * 1.03 + 0.01, 0.0, 1.0)
land_col[..., 2] = np.clip(land_col[..., 2] * 0.90, 0.0, 1.0)

# Snow caps on high peaks (Ararat, Alps, Himalayas, Caucasus)
snow = np.clip((elev - 0.58) / 0.22, 0.0, 1.0) * land_mask
land_col = land_col * (1.0 - 0.72 * snow[..., None]) + np.array([0.93, 0.95, 0.98], dtype=np.float32) * (0.72 * snow[..., None])
land_col = np.clip(land_col * shade[..., None], 0.0, 1.0)

# Composite land + ocean
final_rgb = land_col * land_mask[..., None] + ocean_col * water_mask[..., None]

# Subtle golden coastal edge highlight
coast_line = np.clip(coast_tight * land_mask * 3.8, 0.0, 1.0)
final_rgb = final_rgb * (1.0 - 0.28 * coast_line[..., None]) + np.array([0.82, 0.69, 0.44], dtype=np.float32) * (0.28 * coast_line[..., None])

# Subtle antique brass/gold azimuthal graticule rings & cardinal rays
img = Image.fromarray((np.clip(final_rgb, 0, 1) * 255).astype(np.uint8), mode="RGB")
overlay = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(overlay)
cx, cy = SIZE // 2, SIZE // 2

# Concentric distance rings
for frac in [0.15, 0.32, 0.50, 0.68, 0.85, 0.95]:
    r = int(frac * (SIZE // 2))
    alpha = 46 if frac < 0.9 else 95
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(218, 182, 114, alpha), width=2 if frac > 0.9 else 1)

# 12 radial spokes (aligning with 12 gates / 12 tribes / compass)
for i in range(12):
    ang = math.radians(i * 30)
    r0 = int(0.04 * (SIZE // 2))
    r1 = int(0.98 * (SIZE // 2))
    x0, y0 = cx + r0 * math.cos(ang), cy + r0 * math.sin(ang)
    x1, y1 = cx + r1 * math.cos(ang), cy + r1 * math.sin(ang)
    draw.line([(x0, y0), (x1, y1)], fill=(218, 182, 114, 34), width=1)

# Draw glowing golden Four Rivers of Eden (Tigris, Euphrates, Pishon, Gihon) radiating from Eden headwaters
def to_px(lat_d, lon_d):
    dx, dz = latlon_to_disc(lat_d, lon_d, radius=1.0)
    # dx in [-1, 1], dz = -y_north in [-1, 1] -> image y increases downward = dz
    return (cx + dx * (SIZE // 2), cy + dz * (SIZE // 2))

rivers = [
    # Euphrates
    [(39.7, 41.2), (38.5, 38.8), (36.8, 38.0), (35.3, 40.1), (33.3, 43.8), (31.0, 46.2), (30.0, 48.0)],
    # Tigris
    [(39.7, 41.2), (38.0, 40.2), (36.3, 43.1), (34.2, 43.9), (33.3, 44.4), (31.8, 46.9), (30.0, 48.0)],
    # Gihon (traditional Nile/Cush arc)
    [(39.7, 41.2), (36.2, 37.1), (32.0, 35.6), (30.1, 31.2), (24.0, 32.9), (15.6, 32.5)],
    # Pishon (toward Havilah / Arabia & Persian Gulf)
    [(39.7, 41.2), (38.8, 44.5), (35.5, 48.0), (31.0, 50.5), (27.5, 51.5)],
]
river_layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
rdraw = ImageDraw.Draw(river_layer)
for pts in rivers:
    pxs = [to_px(a, b) for a, b in pts]
    rdraw.line(pxs, fill=(245, 206, 118, 150), width=5)
river_glow = river_layer.filter(ImageFilter.GaussianBlur(radius=4))
overlay = Image.alpha_composite(overlay, river_glow)
for pts in rivers:
    pxs = [to_px(a, b) for a, b in pts]
    draw.line(pxs, fill=(255, 232, 165, 210), width=2)

# Soft golden halo around Jerusalem center
j_layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
jdraw = ImageDraw.Draw(j_layer)
jdraw.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], fill=(245, 205, 115, 110))
j_layer = j_layer.filter(ImageFilter.GaussianBlur(radius=10))
overlay = Image.alpha_composite(overlay, j_layer)

img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
img.save(os.path.join(OUT_DIR, "earth_albedo.jpg"), quality=92, optimize=True)

# Save 1024x1024 elevation & water mask for 3D displacement & custom water shader
elev_final = elev * land_mask * (1.0 - outer_ocean)
# Boost mountain prominence slightly for dramatic 3D relief
elev_final = np.power(np.clip(elev_final, 0.0, 1.0), 0.85)
elev_img = Image.fromarray((elev_final * 255).astype(np.uint8), mode="L").resize((1024, 1024), Image.Resampling.LANCZOS)
elev_img.save(os.path.join(OUT_DIR, "earth_elevation.png"), optimize=True)

water_img = Image.fromarray((np.clip(water_mask, 0.0, 1.0) * 255).astype(np.uint8), mode="L").resize((1024, 1024), Image.Resampling.LANCZOS)
water_img.save(os.path.join(OUT_DIR, "earth_water_mask.png"), optimize=True)

# Compute exact 3D disc coordinates (R = 10) for biblical landmarks
landmarks = {
    "jerusalem": (31.7683, 35.2137),
    "eden": (39.7, 41.2),
    "sinai": (28.5392, 33.9749),
    "ararat": (39.7019, 44.2983),
    "hermon": (33.4162, 35.8570),
    "jordan_dead_sea": (31.5590, 35.4732),
    "babylon": (32.5364, 44.4208),
    "ends_of_earth": (-52.0, -70.0),
}
coords = {k: latlon_to_disc(v[0], v[1], radius=10.0) for k, v in landmarks.items()}
print("LANDMARK_COORDS:", json.dumps(coords, indent=2))
print("DONE! Saved textures to", OUT_DIR)
