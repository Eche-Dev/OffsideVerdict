import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from PIL import Image

from app.config import STORAGE_DIR, settings


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v"}


@dataclass
class ExtractedMedia:
    analysis_id: str
    media_type: Literal["video", "image"]
    original_path: Path
    frames_dir: Path
    frame_filenames: list[str]
    fps: float


def get_ffmpeg_binary() -> str | None:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    try:
        import imageio_ffmpeg  # type: ignore

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def is_ytdlp_available() -> bool:
    try:
        import yt_dlp  # type: ignore  # noqa: F401

        return True
    except Exception:
        return False


def detect_media_type(filename: str, content_type: str | None) -> Literal["video", "image"]:
    ext = Path(filename).suffix.lower()
    if ext in IMAGE_EXTENSIONS or (content_type and content_type.startswith("image/")):
        return "image"
    if ext in VIDEO_EXTENSIONS or (content_type and content_type.startswith("video/")):
        return "video"
    raise ValueError(
        f"Formato no soportado ({filename}). Sube un video (.mp4, .mov, .webm) o imagen (.jpg, .png, .webp)."
    )


def _run_ffmpeg_extract(
    source_path: Path,
    frames_dir: Path,
    start_sec: float = 0.0,
    duration_sec: float | None = None,
) -> tuple[list[str], float]:
    ffmpeg_bin = get_ffmpeg_binary()
    if not ffmpeg_bin:
        raise RuntimeError(
            "No se encontró FFmpeg ni imageio-ffmpeg. Instala imageio-ffmpeg en el entorno Python."
        )

    extract_fps = settings.default_extract_fps
    max_frames = settings.max_extracted_frames
    output_pattern = str(frames_dir / "frame_%04d.jpg")

    cmd = [ffmpeg_bin, "-y"]
    if start_sec > 0:
        cmd.extend(["-ss", f"{start_sec:.2f}"])
    cmd.extend(["-i", str(source_path)])
    if duration_sec is not None and duration_sec > 0:
        cmd.extend(["-t", f"{duration_sec:.2f}"])
    cmd.extend(
        [
            "-vf",
            f"fps={extract_fps},scale='min(1280,iw)':-2",
            "-frames:v",
            str(max_frames),
            "-q:v",
            "3",
            output_pattern,
        ]
    )
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Error extrayendo frames con FFmpeg: {proc.stderr[-400:]}")

    frames = sorted(p.name for p in frames_dir.glob("frame_*.jpg"))
    if not frames:
        raise RuntimeError("No se pudieron extraer frames del video (revisa el segundo inicial del recorte).")
    return frames, float(extract_fps)


def extract_media_frames(
    analysis_id: str,
    raw_bytes: bytes,
    filename: str,
    content_type: str | None,
) -> ExtractedMedia:
    media_type = detect_media_type(filename, content_type)
    job_dir = STORAGE_DIR / analysis_id
    frames_dir = job_dir / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    ext = Path(filename).suffix.lower() or (".jpg" if media_type == "image" else ".mp4")
    original_path = job_dir / f"source{ext}"
    original_path.write_bytes(raw_bytes)

    if media_type == "image":
        frame_name = "frame_0000.jpg"
        frame_path = frames_dir / frame_name
        with Image.open(original_path) as img:
            rgb = img.convert("RGB")
            rgb.save(frame_path, format="JPEG", quality=92)
        return ExtractedMedia(
            analysis_id=analysis_id,
            media_type="image",
            original_path=original_path,
            frames_dir=frames_dir,
            frame_filenames=[frame_name],
            fps=1.0,
        )

    frames, fps = _run_ffmpeg_extract(original_path, frames_dir)
    return ExtractedMedia(
        analysis_id=analysis_id,
        media_type="video",
        original_path=original_path,
        frames_dir=frames_dir,
        frame_filenames=frames,
        fps=fps,
    )


def download_and_extract_url_frames(
    analysis_id: str,
    url: str,
    start_sec: float = 0.0,
    duration_sec: float = 8.0,
) -> ExtractedMedia:
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("URL inválida. Debe comenzar por http:// o https://.")

    try:
        import yt_dlp  # type: ignore
    except ImportError as exc:
        raise RuntimeError("yt-dlp no está instalado en el entorno Python.") from exc

    job_dir = STORAGE_DIR / analysis_id
    frames_dir = job_dir / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)
    out_template = str(job_dir / "downloaded.%(ext)s")

    ydl_opts = {
        "format": "best[height<=720][ext=mp4]/best[height<=720]/best",
        "outtmpl": out_template,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "socket_timeout": 25,
    }

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url.strip(), download=True)
        downloaded_path = Path(ydl.prepare_filename(info))

    if not downloaded_path.exists():
        candidates = list(job_dir.glob("downloaded.*"))
        if not candidates:
            raise RuntimeError("No se pudo descargar el video desde el enlace proporcionado.")
        downloaded_path = candidates[0]

    frames, fps = _run_ffmpeg_extract(
        downloaded_path,
        frames_dir,
        start_sec=start_sec,
        duration_sec=duration_sec,
    )
    return ExtractedMedia(
        analysis_id=analysis_id,
        media_type="video",
        original_path=downloaded_path,
        frames_dir=frames_dir,
        frame_filenames=frames,
        fps=fps,
    )
