import os
import urllib.request

icons = {
    "favorites": "star",
    "file-manager": "folder-closed",
    "settings": "settings"
}

sizes = {
    "": "30",
    "@2x": "60",
    "@3x": "90"
}

target_dir = os.path.join("assets", "images", "tabIcons")
os.makedirs(target_dir, exist_ok=True)

for name, icon_type in icons.items():
    for suffix, size in sizes.items():
        url = f"https://img.icons8.com/ios-glyphs/{size}/ffffff/{icon_type}.png"
        filename = f"{name}{suffix}.png"
        filepath = os.path.join(target_dir, filename)
        print(f"Downloading {url} to {filepath}...")
        try:
            # Add user-agent header to avoid potential bot blocks
            req = urllib.request.Request(
                url, 
                headers={'User-Agent': 'Mozilla/5.0'}
            )
            with urllib.request.urlopen(req) as response:
                with open(filepath, 'wb') as out_file:
                    out_file.write(response.read())
            print(f"Success: {filename}")
        except Exception as e:
            print(f"Failed to download {filename}: {e}")

print("Icon download script finished.")
