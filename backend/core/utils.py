import base64
import uuid
from pathlib import Path
from PIL import Image
from io import BytesIO

from backend.config import DATA_DIR

def save_base64_image(base64_str: str, save_dir: Path) -> Path:
    """如果 base64_str 包含 header (data:image/...), 去掉它并保存"""
    if "," in base64_str:
        base64_str = base64_str.split(",")[1]
    
    image_data = base64.b64decode(base64_str)
    image = Image.open(BytesIO(image_data))
    
    # 生成唯一文件名
    filename = f"upload_{uuid.uuid4().hex}.png"
    file_path = save_dir / filename
    
    image.save(file_path)
    return file_path

def get_image_url(file_path: Path) -> str:
    """
    将本地文件路径转换为前端可访问的相对 URL (通过 /static 代理)
    
    假设:
    1. static 挂载在 /static
    2. static 指向 DATA_DIR (backend/data)
    """
    try:
        # 尝试计算相对于 DATA_DIR 的路径
        # e.g. /.../backend/data/images/foo.png -> images/foo.png
        # e.g. /.../backend/data/uploads/bar.png -> uploads/bar.png
        relative_path = file_path.relative_to(DATA_DIR)
        return f"/static/{relative_path}"
    except ValueError:
        # 如果不在 DATA_DIR 下，回退到旧逻辑（假设在 default image dir）
        # 这里可能需要更稳健的处理，但暂时保持兼容
        return f"/static/images/{file_path.name}"
