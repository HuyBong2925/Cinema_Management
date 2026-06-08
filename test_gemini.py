import os, requests, json

def run():
    api_key = ""
    env_path = "/Users/ngovanhuy/Cinema_Management/.env"
    with open(env_path, "r") as f:
        for line in f:
            if line.startswith("GEMINI_API_KEY="):
                api_key = line.strip().split("=")[1]
                break
    
    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}"
    resp = requests.get(url)
    print(resp.json())

run()
