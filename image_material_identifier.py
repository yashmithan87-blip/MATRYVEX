from PIL import Image
from collections import Counter
from pathlib import Path

def identify_from_image(image_path):

    path = Path(image_path)

    if not path.exists():
        return {
            "success": False,
            "message": "Image file not found."
        }

    try:
        image = Image.open(path)
        image.verify()

        return {
            "success": True,
            "message": "Image uploaded successfully.",
            "filename": path.name,
            "image_format": image.format
        }

    except Exception:
        return {
            "success": False,
            "message": "Unable to read this image."
        }


if __name__ == "__main__":

    print("===== MATRYVEX IMAGE IDENTIFIER =====")

    image_path = input("Enter image path: ")

    result = identify_from_image(image_path)

    print(result)
    