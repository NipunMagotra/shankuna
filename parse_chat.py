import os
import re
import json
from collections import Counter, defaultdict

CHAT_DIR = "chats"
CHAT_PATTERN = re.compile(r"^\[[\d:]+\]\s+([^:]+):\s+(.+)$")

KNOWN_EMOTES = {
    "LUL", "LULW", "OMEGALUL", "KEKW", "PogChamp", "Pog", "PogU", "Poggers",
    "POGGERS", "monkaS", "monkaW", "monkaHmm", "monkaGIGA", "PepeHands",
    "PepeLaugh", "Pepega", "PepeJam", "widepeepoHappy", "widepeepoSad",
    "peepoHappy", "peepoSad", "peepoClap", "COPIUM", "HOPIUM", "Copege",
    "Sadge", "Madge", "Gladge", "catJAM", "catKISS", "EZ", "FeelsStrongMan",
    "FeelsBadMan", "FeelsGoodMan", "FeelsOkayMan", "Clap", "HYPERS",
    "PauseChamp", "Stare", "BASED", "Bedge", "Chatting", "modCheck",
    "GIGACHAD", "gigachad", "Clueless", "Aware", "forsenCD", "ICANT",
    "Susge", "xdd", "xD", "LMAO", "KEK", "WeirdChamp", "widepeepohappy",
    "BibleThump", "4Head", "Jebaited", "HeyGuys", "KappaClaus", "Kappa",
    "KappaPride", "ResidentSleeper", "NotLikeThis", "VoHiYo", "WutFace",
    "DansGame", "TriHard", "cmonBruh", "haHAA", "gachiHYPER", "gachiGASM",
    "BOOBA", "YEP", "NOP", "NOPE", "D:", "xqcL", "OkayChamp", "5Head",
    "3Head", "pepeD", "pepeMeltdown", "FeelsDankMan", "WAYTOODANK",
    "forsenE", "forsenPls", "PETTHE", "Okayge", "TriKool", "blobDance",
    "RareParrot", "peepoBlanket", "peepoGlad", "DIESOFCRINGE",
    "shanksKEK", "shanksW", "shanksL", "shanksLUL", "shanksPog",
    "shanksSad", "shanksHappy", "shanksRage", "shanksEZ",
    "BANG", "W", "L", "GG", "WP", "POG", "KEKWait",
}

BOTS = {"fossabot", "streamelements", "nightbot", "moobot", "streamlabs", "commanderroot", "soundalerts"}

user_msg_count = Counter()
word_freq = Counter()
emote_freq = Counter()
total_messages = 0
total_streams = 0

# For search: store user -> list of messages
user_messages_map = defaultdict(list)

# Per-user word usage for search
user_word_count = defaultdict(Counter)

chat_files = sorted([f for f in os.listdir(CHAT_DIR) if f.startswith("chat_v") and f.endswith(".txt")])
total_streams = len(chat_files)

for fname in chat_files:
    filepath = os.path.join(CHAT_DIR, fname)
    
    with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            line = line.strip()
            m = CHAT_PATTERN.match(line)
            if not m:
                continue
            
            username = m.group(1).strip()
            message = m.group(2).strip()
            
            if username.lower() in BOTS:
                continue
            
            total_messages += 1
            uname_lower = username.lower()
            user_msg_count[uname_lower] += 1
            
            # Store messages (keep only first 50 per user to limit size)
            if len(user_messages_map[uname_lower]) < 50:
                user_messages_map[uname_lower].append(message)
            
            words = message.split()
            for w in words:
                clean = w.strip(".,!?;:'\"()[]{}@#$%^&*")
                if not clean:
                    continue
                wl = clean.lower()
                word_freq[wl] += 1
                user_word_count[uname_lower][wl] += 1
                if clean in KNOWN_EMOTES:
                    emote_freq[clean] += 1

print(f"Parsed {total_messages} messages from {total_streams} streams")

# Top chatters (top 200)
top_chatters = [{"name": name, "count": count} for name, count in user_msg_count.most_common(200)]

# Top emotes (top 50)
top_emotes = [{"emote": emote, "count": count} for emote, count in emote_freq.most_common(50)]

# Top words
STOP_WORDS = {"the", "a", "an", "is", "it", "to", "in", "of", "and", "or", "for", "on", "at", "i", "u", "me", "my", "do", "so", "no", "he", "we", "be", "if", "im", "not", "but", "was", "are", "this", "that", "with", "just", "you", "its", "his", "her", "has", "had", "did", "get", "got", "can", "up", "out", "all", "what", "who", "how", "why", "when", "from", "they", "them", "than", "then", "too", "also", "been", "were", "have", "will", "your", "like", "dont", "lo", "ww", "hah", "lul", "ur"}
top_words = [{"word": w, "count": c} for w, c in word_freq.most_common(500) if w not in STOP_WORDS and len(w) > 1][:100]

# Build per-word top users (for the top 500 words)
word_top_users = {}
top_word_set = set(w["word"] for w in top_words)
for word in top_word_set:
    users_for_word = []
    for user, wcounter in user_word_count.items():
        if word in wcounter:
            users_for_word.append({"name": user, "count": wcounter[word]})
    users_for_word.sort(key=lambda x: x["count"], reverse=True)
    word_top_users[word] = users_for_word[:5]

# Also build a general word->top users index for any searched word
# We'll store the full user_word_count compactly for server-side search
# But since this is client-side, let's store a compact searchable index

# For each user, store their top 30 words
user_top_words = {}
for user in user_msg_count.most_common(200):
    uname = user[0]
    top_w = user_word_count[uname].most_common(30)
    user_top_words[uname] = {w: c for w, c in top_w}

data = {
    "stats": {
        "totalMessages": total_messages,
        "totalStreams": total_streams,
        "uniqueChatters": len(user_msg_count),
    },
    "topChatters": top_chatters,
    "topEmotes": top_emotes,
    "topWords": top_words,
    "wordTopUsers": word_top_users,
    "userTopWords": user_top_words,
    "userSampleMessages": {u: msgs for u, msgs in list(user_messages_map.items())[:200]},
}

# Write aggregated stats (small file)
output_path = os.path.join(".", "chat_data.json")
with open(output_path, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False)

# Write full search index: word -> [{user, count}] for ALL words
# This allows searching any word
word_to_user_counts = defaultdict(list)
for user, wcounter in user_word_count.items():
    for word, count in wcounter.items():
        if len(word) >= 2:
            word_to_user_counts[word].append([user, count])

search_index = {}
all_words_sorted = word_freq.most_common()
for word, count in all_words_sorted:
    if len(word) < 2 or count < 3:
        continue
    users_for_word = word_to_user_counts.get(word, [])
    users_for_word.sort(key=lambda x: x[1], reverse=True)
    search_index[word] = {
        "total": count,
        "top5": users_for_word[:5]
    }

search_path = os.path.join(".", "search_index.json")
with open(search_path, "w", encoding="utf-8") as f:
    json.dump(search_index, f, ensure_ascii=False)

print(f"Stats data: {os.path.getsize(output_path) / 1024 / 1024:.2f} MB")
print(f"Search index: {os.path.getsize(search_path) / 1024 / 1024:.2f} MB")
print(f"  - {len(top_chatters)} top chatters")
print(f"  - {len(top_emotes)} top emotes")
print(f"  - {len(top_words)} top words")
print(f"  - {len(search_index)} searchable words")
