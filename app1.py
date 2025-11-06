from flask import Flask, request, jsonify, session
from flask_cors import CORS
import json
import os
import hashlib
import uuid
from datetime import datetime, timedelta
import jwt
import pdfplumber
import pandas as pd
import io

app = Flask(__name__)
app.secret_key = 'your-secret-key-here'
CORS(app, supports_credentials=True)

# JSON fayllar yo'llari
USERS_FILE = 'data/users.json'
WORDS_FILE = 'data/korean_words.json'
USER_WORDS_FILE = 'data/user_words.json'
TESTS_FILE = 'data/tests.json'

# Admin parol
ADMIN_PASSWORD = os.environ.get('ADMIN_UPLOAD_PASSWORD', 'admin123')

# Ma'lumotlar papkasini yaratish
os.makedirs('data', exist_ok=True)

def load_json(filename):
    if os.path.exists(filename):
        with open(filename, 'r', encoding='utf-8') as f:
            return json.load(f)
    return []

def save_json(filename, data):
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def generate_token(user_id):
    payload = {
        'user_id': user_id,
        'exp': datetime.utcnow() + timedelta(hours=24)
    }
    return jwt.encode(payload, app.secret_key, algorithm='HS256')

def verify_token(token):
    try:
        payload = jwt.decode(token, app.secret_key, algorithms=['HS256'])
        return payload['user_id']
    except:
        return None

# Performance thresholds for average scoring
PERFORMANCE_THRESHOLDS = [50, 200, 500, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 15000]

# Auth endpoints
@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json
    users = load_json(USERS_FILE)
    
    # Foydalanuvchi mavjudligini tekshirish
    for user in users:
        if user['email'] == data['email']:
            return jsonify({'error': 'Email already exists'}), 400
    
    new_user = {
        'id': str(uuid.uuid4()),
        'username': data['username'],
        'email': data['email'],
        'password_hash': hash_password(data['password']),
        'total_points': 0,
        'rank': 'Starter',
        'learned_words': [],
        'best_performances': {},
        'created_at': datetime.now().isoformat()
    }
    
    users.append(new_user)
    save_json(USERS_FILE, users)
    
    token = generate_token(new_user['id'])
    return jsonify({'token': token, 'user': {
        'id': new_user['id'],
        'username': new_user['username'],
        'email': new_user['email'],
        'total_points': new_user['total_points'],
        'rank': new_user['rank'],
        'best_performances': new_user['best_performances']
    }})

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.json
    users = load_json(USERS_FILE)
    
    for user in users:
        if user['email'] == data['email'] and user['password_hash'] == hash_password(data['password']):
            token = generate_token(user['id'])
            return jsonify({'token': token, 'user': {
                'id': user['id'],
                'username': user['username'],
                'email': user['email'],
                'total_points': user['total_points'],
                'rank': user['rank'],
                'best_performances': user.get('best_performances', {})
            }})
    
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/me', methods=['GET'])
def get_profile():
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401
    
    users = load_json(USERS_FILE)
    for user in users:
        if user['id'] == user_id:
            return jsonify({
                'id': user['id'],
                'username': user['username'],
                'email': user['email'],
                'total_points': user['total_points'],
                'rank': user['rank'],
                'best_performances': user.get('best_performances', {})
            })
    
    return jsonify({'error': 'User not found'}), 404

# Words endpoints
@app.route('/api/words', methods=['GET'])
def get_words():
    words = load_json(WORDS_FILE)
    
    page = request.args.get('page', 1, type=int)
    limit = request.args.get('limit', 100, type=int) # Default 100 words per page

    start_index = (page - 1) * limit
    end_index = start_index + limit
    
    paginated_words = words[start_index:end_index]
    total_words_count = len(words)
    
    return jsonify({
        'words': paginated_words,
        'total_count': total_words_count,
        'page': page,
        'limit': limit,
        'has_more': end_index < total_words_count
    })

@app.route('/api/words/ids', methods=['GET'])
def get_all_word_ids():
    words = load_json(WORDS_FILE)
    all_ids = [word['id'] for word in words]
    return jsonify(all_ids)

@app.route('/api/user-words', methods=['GET'])
def get_user_words():
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401
    
    user_words = load_json(USER_WORDS_FILE)
    words = load_json(WORDS_FILE)
    
    user_word_ids = [uw['word_id'] for uw in user_words if uw['user_id'] == user_id]
    selected_words = [w for w in words if w['id'] in user_word_ids]
    
    return jsonify(selected_words)

@app.route('/api/user-words/update', methods=['POST'])
def update_user_words():
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.json
    add_word_ids = data.get('add_word_ids', [])
    remove_word_ids = data.get('remove_word_ids', [])
    
    user_words = load_json(USER_WORDS_FILE)
    
    # So'zlarni qo'shish
    for word_id in add_word_ids:
        exists = any(uw['user_id'] == user_id and uw['word_id'] == word_id for uw in user_words)
        if not exists:
            user_words.append({
                'user_id': user_id,
                'word_id': word_id,
                'added_at': datetime.now().isoformat()
            })
            
    # So'zlarni olib tashlash
    user_words = [uw for uw in user_words if not (uw['user_id'] == user_id and uw['word_id'] in remove_word_ids)]
    
    save_json(USER_WORDS_FILE, user_words)
    return jsonify({'success': True})

# Test endpoints
@app.route('/api/tests', methods=['POST'])
def start_test():
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401
    
    tests = load_json(TESTS_FILE)
    test_id = str(uuid.uuid4())
    
    new_test = {
        'id': test_id,
        'user_id': user_id,
        'started_at': datetime.now().isoformat(),
        'finished_at': None,
        'points': 0,
        'answers': []
    }
    
    tests.append(new_test)
    save_json(TESTS_FILE, tests)
    
    return jsonify({'test_id': test_id})

def calculate_rank(total_points):
    if total_points >= 8001:
        return "Grandmaster"
    elif total_points >= 5001:
        return "Legend"
    elif total_points >= 2501:
        return "Dominus"
    elif total_points >= 1001:
        return "Ascended"
    elif total_points >= 301:
        return "Master"
    elif total_points >= 101:
        return "Learner"
    return "Starter"

@app.route('/api/tests/<test_id>/answer', methods=['POST'])
def submit_test_answer(test_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.json
    word_id = data.get('word_id')
    stage = data.get('stage')  # 'MCQ' or 'TYPING'
    answer = data.get('answer')
    is_correct = data.get('is_correct')
    
    tests = load_json(TESTS_FILE)
    
    # Test topish va javobni qo'shish
    for test in tests:
        if test['id'] == test_id and test['user_id'] == user_id:
            test['answers'].append({
                'word_id': word_id,
                'stage': stage,
                'answer': answer,
                'is_correct': is_correct
            })
            break
    
    save_json(TESTS_FILE, tests)
    return jsonify({'success': True})

@app.route('/api/tests/<test_id>/finish', methods=['POST'])
def finish_test(test_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)
    
    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401
    
    tests = load_json(TESTS_FILE)
    users = load_json(USERS_FILE)
    
    # Testni topish
    test = None
    for t in tests:
        if t['id'] == test_id and t['user_id'] == user_id:
            test = t
            break
    
    if not test:
        return jsonify({'error': 'Test not found'}), 404
    
    # Foydalanuvchini topish
    user = None
    for u in users:
        if u['id'] == user_id:
            user = u
            break
    
    if not user:
        return jsonify({'error': 'User not found'}), 404

    points_earned_this_test = 0
    words_learned_in_this_test = []

    # Har bir javobni ko'rib chiqamiz va yangi o'rganilgan so'zlar uchun ball beramiz
    for answer_data in test['answers']:
        if answer_data['is_correct']:
            word_id = answer_data['word_id']
            if word_id not in user['learned_words']:
                user['learned_words'].append(word_id)
                points_earned_this_test += 1
                words_learned_in_this_test.append(word_id)
    
    # Test natijalarini hisoblash (foizlar uchun)
    mcq_answers = [a for a in test['answers'] if a['stage'] == 'MCQ']
    typing_answers = [a for a in test['answers'] if a['stage'] == 'TYPING']

    total_mcq_questions = len(mcq_answers)
    correct_mcq_answers = sum(1 for a in mcq_answers if a['is_correct'])
    mcq_percent = (correct_mcq_answers / total_mcq_questions * 100) if total_mcq_questions > 0 else 0

    total_typing_questions = len(typing_answers)
    correct_typing_answers = sum(1 for a in typing_answers if a['is_correct'])
    typing_percent = (correct_typing_answers / total_typing_questions * 100) if total_typing_questions > 0 else 0

    # Testda qatnashgan so'zlar sonini aniqlash
    tested_word_ids = set(a['word_id'] for a in test['answers'])
    test_word_count = len(tested_word_ids)

    # Eng yaxshi natijalarni yangilash
    relevant_threshold = None
    for threshold in PERFORMANCE_THRESHOLDS:
        if test_word_count <= threshold:
            relevant_threshold = str(threshold)
            break
    
    if relevant_threshold:
        current_combined_score = mcq_percent + typing_percent
        
        existing_performance = user['best_performances'].get(relevant_threshold)
        
        if not existing_performance or \
           current_combined_score > (existing_performance['mcq_percent'] + existing_performance['typing_percent']):
            user['best_performances'][relevant_threshold] = {
                'mcq_percent': round(mcq_percent, 2),
                'typing_percent': round(typing_percent, 2)
            }

    # Testni yakunlash
    test['finished_at'] = datetime.now().isoformat()
    test['points'] = points_earned_this_test
    
    # Foydalanuvchi ballarini yangilash
    user['total_points'] += points_earned_this_test
    user['rank'] = calculate_rank(user['total_points'])
    
    save_json(TESTS_FILE, tests)
    save_json(USERS_FILE, users)
    
    return jsonify({
        'points': points_earned_this_test,
        'total_points': user['total_points'],
        'new_rank': user['rank'],
        'words_learned_in_this_test': words_learned_in_this_test,
        'mcq_percent': round(mcq_percent, 2),
        'typing_percent': round(typing_percent, 2),
        'best_performances': user['best_performances']
    })

@app.route('/api/leaderboard', methods=['GET'])
def get_leaderboard():
    users = load_json(USERS_FILE)
    
    # Balllar bo'yicha tartiblash
    sorted_users = sorted(users, key=lambda x: x['total_points'], reverse=True)
    
    # Top 50 foydalanuvchini qaytarish
    leaderboard = []
    for i, user in enumerate(sorted_users[:50]):
        leaderboard.append({
            'id': user['id'],
            'username': user['username'],
            'total_points': user['total_points'],
            'rank': user['rank'],
            'position': i + 1,
            'best_performances': user.get('best_performances', {})
        })
    
    return jsonify(leaderboard)

# PDF dan so'zlarni ajratib olish funksiyasi
def extract_words_from_pdf_stream(pdf_stream) -> pd.DataFrame:
    records = []
    with pdfplumber.open(pdf_stream) as pdf:
        for page_num, page in enumerate(pdf.pages, start=1):
            tables = page.extract_tables()
            if not tables:
                print(f"[INFO] Page {page_num}: no tables found")
                continue
            print(f"[INFO] Page {page_num}: {len(tables)} table(s) found")
            for tbl_idx, table in enumerate(tables, start=1):
                print(f" -> Table #{tbl_idx}: {len(table)} row(s)")
                for row in table:
                    cleaned = [cell.strip() if cell else "" for cell in row]
                    if not any(cleaned):
                        continue
                    if len(cleaned) < 3:
                        print(f"   [SKIP] too few columns: {cleaned}")
                        continue
                    record = {
                        "ko": cleaned[1],
                        "uz": cleaned[2],
                        "level": 1, # Default level 1
                    }
                    records.append(record)
    if not records:
        raise RuntimeError("No valid table rows could be extracted from the PDF.")
    df = pd.DataFrame.from_records(records, columns=["ko", "uz", "level"])
    return df

@app.route('/api/admin/upload-words', methods=['POST'])
def admin_upload_words():
    admin_pass = request.form.get('password')
    if admin_pass != ADMIN_PASSWORD:
        return jsonify({'error': 'Invalid admin password'}), 403

    if 'pdf_file' not in request.files:
        return jsonify({'error': 'No PDF file provided'}), 400

    pdf_file = request.files['pdf_file']
    if pdf_file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if pdf_file and pdf_file.filename.endswith('.pdf'):
        try:
            pdf_stream = io.BytesIO(pdf_file.read())
            new_words_df = extract_words_from_pdf_stream(pdf_stream)
            
            existing_words = [] # Barcha eski so'zlarni o'chiramiz
            
            max_id = 0 
            
            words_to_add = []
            for _, row in new_words_df.iterrows():
                is_duplicate = any(
                    word['ko'] == row['ko'] and word['uz'] == row['uz']
                    for word in words_to_add
                )
                if not is_duplicate:
                    max_id += 1
                    words_to_add.append({
                        'id': max_id,
                        'ko': row['ko'],
                        'uz': row['uz'],
                        'level': row['level']
                    })
            
            existing_words.extend(words_to_add)
            save_json(WORDS_FILE, existing_words)
            
            return jsonify({'success': True, 'added_count': len(words_to_add), 'total_words': len(existing_words)})
        except Exception as e:
            print(f"Error processing PDF: {e}")
            return jsonify({'error': f'Error processing PDF: {str(e)}'}), 500
    else:
        return jsonify({'error': 'Invalid file type. Only PDF is allowed.'}), 400

if __name__ == '__main__':
    # Sample data yaratish
    if not os.path.exists(WORDS_FILE):
        sample_words = [
            {"id": 1, "ko": "안녕하세요", "uz": "Salom", "level": 1},
            {"id": 2, "ko": "감사합니다", "uz": "Rahmat", "level": 1},
            {"id": 3, "ko": "죄송합니다", "uz": "Kechirasiz", "level": 1},
            {"id": 4, "ko": "사랑", "uz": "Sevgi", "level": 2},
            {"id": 5, "ko": "친구", "uz": "Do'st", "level": 2},
            {"id": 6, "ko": "가족", "uz": "Oila", "level": 2},
            {"id": 7, "ko": "학교", "uz": "Maktab", "level": 3},
            {"id": 8, "ko": "선생님", "uz": "O'qituvchi", "level": 3},
            {"id": 9, "ko": "학생", "uz": "O'quvchi", "level": 3},
            {"id": 10, "ko": "책", "uz": "Kitob", "level": 1},
            {"id": 11, "ko": "물", "uz": "Suv", "level": 1},
            {"id": 12, "ko": "밥", "uz": "Ovqat", "level": 1},
            {"id": 13, "ko": "집", "uz": "Uy", "level": 1},
            {"id": 14, "ko": "자동차", "uz": "Mashina", "level": 2},
            {"id": 15, "ko": "버스", "uz": "Avtobus", "level": 2},
            {"id": 16, "ko": "지하철", "uz": "Metro", "level": 2},
            {"id": 17, "ko": "공부", "uz": "O'qish", "level": 3},
            {"id": 18, "ko": "운동", "uz": "Sport", "level": 3},
            {"id": 19, "ko": "음악", "uz": "Musiqa", "level": 3},
            {"id": 20, "ko": "영화", "uz": "Kino", "level": 3}
        ]
        for i in range(21, 101):
            sample_words.append({"id": i, "ko": f"단어{i}", "uz": f"So'z{i}", "level": (i % 3) + 1})
        save_json(WORDS_FILE, sample_words)
    
    if not os.path.exists(USERS_FILE):
        save_json(USERS_FILE, [])
    else:
        users_data = load_json(USERS_FILE)
        updated_users = False
        for user in users_data:
            if 'learned_words' not in user:
                user['learned_words'] = []
                updated_users = True
            if 'best_performances' not in user:
                user['best_performances'] = {}
                updated_users = True
        if updated_users:
            save_json(USERS_FILE, users_data)

    if not os.path.exists(USER_WORDS_FILE):
        save_json(USER_WORDS_FILE, [])
    
    if not os.path.exists(TESTS_FILE):
        save_json(TESTS_FILE, [])
    
app.run(host='0.0.0.0', debug=True, port=5000)

