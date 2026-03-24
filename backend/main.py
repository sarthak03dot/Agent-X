import os
import json
import requests
from datetime import datetime
from typing import Optional, List

from fastapi import FastAPI, Depends, HTTPException, status, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt

from database import users_collection, usage_collection, chats_collection, db
from models import UserCreate, UserInDB, UserOut, Token, TokenData, UsageRecord
from auth import verify_password, get_password_hash, create_access_token, ALGORITHM, SECRET_KEY
from typing import Any

app = FastAPI()

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
MODEL = os.getenv("MODEL", "qwen2.5-coder:1.5b-base")

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)

# --- AUTH HELPERS ---

async def get_current_user(token: str = Depends(oauth2_scheme)) -> Any:
    if not token:
        return None
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = await users_collection.find_one({"email": email})
    if user is None:
        raise credentials_exception
    return user

async def get_user_usage(user_id: Any, ip: str) -> Any:
    today = datetime.now().strftime("%Y-%m-%d")
    query = {"date": today}
    if user_id:
        query["user_id"] = str(user_id)
    else:
        query["ip_address"] = ip
        query["user_id"] = None

    usage = await usage_collection.find_one(query)
    if not usage:
        usage_data = {
            "user_id": str(user_id) if user_id else None,
            "ip_address": ip,
            "date": today,
            "chat_count": 0,
            "voice_count": 0
        }
        await usage_collection.insert_one(usage_data)
        return usage_data
    return usage

async def increment_usage(user_id: Any, ip: str, type: str = "chat"):
    today = datetime.now().strftime("%Y-%m-%d")
    query = {"date": today}
    if user_id:
        query["user_id"] = str(user_id)
    else:
        query["ip_address"] = ip
        query["user_id"] = None
    
    update = {"$inc": {f"{type}_count": 1}}
    await usage_collection.update_one(query, update)

# --- LLM HELPERS ---

def ask_llm(prompt):
    try:
        response = requests.post(
            OLLAMA_URL,
            json={"model": MODEL, "prompt": prompt, "stream": False},
            timeout=30
        )
        data = response.json()
        return data.get("response", "")
    except Exception as e:
        return f"Error connecting to AI: {str(e)}"

def ask_llm_stream(prompt):
    try:
        response = requests.post(
            OLLAMA_URL,
            json={"model": MODEL, "prompt": prompt, "stream": True},
            stream=True,
            timeout=30
        )
        for line in response.iter_lines():
            if line:
                chunk = json.loads(line.decode())
                if "response" in chunk:
                    yield chunk["response"]
    except Exception as e:
        yield f"Error connecting to AI: {str(e)}"

# --- ENDPOINTS ---

@app.post("/register", response_model=UserOut)
async def register(user: UserCreate):
    existing_user = await users_collection.find_one({"email": user.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_pass = get_password_hash(user.password)
    user_data = user.dict()
    del user_data["password"]
    user_data["hashed_password"] = hashed_pass
    user_data["created_at"] = datetime.utcnow()
    
    result = await users_collection.insert_one(user_data)
    user_data["id"] = str(result.inserted_id)
    return user_data

@app.post("/token", response_model=Token)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    user = await users_collection.find_one({"email": form_data.username})
    if not user or not verify_password(form_data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = create_access_token(data={"sub": user["email"]})
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/me", response_model=UserOut)
async def read_users_me(current_user: Any = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    current_user["id"] = str(current_user["_id"])
    return current_user

@app.get("/usage")
async def check_usage(request: Request, user: Any = Depends(get_current_user)):
    ip = request.client.host
    usage = await get_user_usage(user["_id"] if user else None, ip)
    
    limit = 10 if user else 5
    remaining_chat = max(0, limit - usage["chat_count"])
    remaining_voice = max(0, (10 if user else 0) - usage["voice_count"])
    
    return {
        "chat_count": usage["chat_count"],
        "voice_count": usage["voice_count"],
        "chat_limit": limit,
        "voice_limit": 10 if user else 0,
        "remaining_chat": remaining_chat,
        "remaining_voice": remaining_voice,
        "is_authenticated": user is not None
    }

@app.post("/chat")
async def chat(request: Request, msg_req: dict, user: Any = Depends(get_current_user)):
    ip = request.client.host
    usage = await get_user_usage(user["_id"] if user else None, ip)
    
    limit = 10 if user else 5
    if usage["chat_count"] >= limit:
        raise HTTPException(status_code=403, detail="Daily chat limit reached")
    
    reply = ask_llm(msg_req.get("message", ""))
    await increment_usage(user["_id"] if user else None, ip, "chat")
    
    return {"response": reply}

@app.post("/chat-stream")
async def chat_stream(request: Request, msg_req: dict, user: Any = Depends(get_current_user)):
    ip = request.client.host
    usage = await get_user_usage(user["_id"] if user else None, ip)
    
    limit = 10 if user else 5
    if usage["chat_count"] >= limit:
        raise HTTPException(status_code=403, detail="Daily chat limit reached")
    
    await increment_usage(user["_id"] if user else None, ip, "chat")
    return StreamingResponse(
        ask_llm_stream(msg_req.get("message", "")),
        media_type="text/plain"
    )

@app.get("/history")
async def get_history(user: Any = Depends(get_current_user)):
    if not user:
        return []
    
    history = await chats_collection.find({"user_id": str(user["_id"])}).sort("timestamp", -1).to_list(100)
    for item in history:
        item["id"] = str(item["_id"])
        del item["_id"]
    return history

@app.post("/history")
async def save_history(chat_data: dict, user: Any = Depends(get_current_user)):
    if not user:
        return {"status": "guest"}
    
    chat_session = {
        "user_id": str(user["_id"]),
        "title": chat_data.get("title", "New Chat"),
        "messages": chat_data.get("messages", []),
        "timestamp": datetime.utcnow()
    }
    result = await chats_collection.insert_one(chat_session)
    return {"id": str(result.inserted_id)}

@app.post("/voice-chat")
async def voice_chat(request: Request, msg_req: dict, user: Any = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Voice chat requires login")
    
    ip = request.client.host
    usage = await get_user_usage(user["_id"], ip)
    
    if usage["voice_count"] >= 10:
        raise HTTPException(status_code=403, detail="Daily voice limit reached")
    
    reply = ask_llm(msg_req.get("message", ""))
    await increment_usage(user["_id"], ip, "voice")
    
    return {"response": reply, "voice": "Voice response simulation"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)