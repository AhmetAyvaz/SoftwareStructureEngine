"""
Fix Unicode print statements in views.py
Replace all print() calls with logger calls
"""
import re

# Read the file
file_path = r"C:\Users\kerem\OneDrive\Masaüstü\Plaka Takip Proje\Ongoing Project\SoftwareStructureEngine\backend\apps\metadata\views.py"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Replace print() with logger.info()
# Pattern to match print statements
print_pattern = r'print\((.*?)\)'

def replace_print(match):
    """Replace print with appropriate logger call"""
    args = match.group(1)

    # Determine log level based on content
    if '❌' in args or 'ERROR' in args.upper() or 'FAIL' in args.upper():
        return f'logger.error({args})'
    elif '⚠️' in args or 'WARNING' in args.upper():
        return f'logger.warning({args})'
    else:
        return f'logger.info({args})'

# Replace all print statements
content = re.sub(print_pattern, replace_print, content)

# Remove emoji characters from logger messages (optional - keep them in logger)
# We can keep emojis in logger as they won't be printed to console directly

# Write back
with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Fixed all print() statements in views.py")
