from material_database import get_material


def identify_material(material_name):

    material = get_material(material_name)

    if material is None:
        return {
            "success": False,
            "message": "Material not found."
        }

    return {
        "success": True,
        "material": material["name"],
        "properties": material["properties"],
        "next_life": material["next_life"]
    }