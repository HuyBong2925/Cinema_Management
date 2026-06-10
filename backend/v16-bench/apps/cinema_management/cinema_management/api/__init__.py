import os

# pyrefly: ignore [missing-import]
from dotenv import load_dotenv  # pyrefly: ignore [missing-import]

# Load .env file from root project directory
dotenv_path = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "../../../../../../.env")
)
load_dotenv(dotenv_path)

# from . import test_api
