from material_engine import identify_material


def recommend_next_life(material_name):

    result = identify_material(material_name)

    if not result["success"]:
        return {
            "success": False,
            "message": result["message"]
        }

    recommendations = result["next_life"]

    return {
        "success": True,
        "material": result["material"],
        "properties": result["properties"],
        "recommendations": recommendations,
        "total_options": len(recommendations),
        "message": "Next-life recommendations generated successfully."
    }


if __name__ == "__main__":

    materials = [
        "Sugarcane Bagasse",
        "Rice Straw",
        "Wheat Straw",
        "Coconut Husk",
        "Banana Pseudostem",
        "Groundnut Shell",
        "Corn Cob",
        "Coffee Husk"
    ]

    print("\n========== MATRYVEX ==========")
    print("AGRICULTURAL NEXT-LIFE ENGINE")
    print("==============================")

    for material in materials:

        result = recommend_next_life(material)

        print("\nMaterial:", material)

        if result["success"]:

            for number, option in enumerate(result["recommendations"], 1):
                print(f"{number}. {option}")

            print("Total Options:", result["total_options"])
            print("Status: SUCCESS")

        else:
            print("Status: FAILED")
            print(result["message"])