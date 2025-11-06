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
import logging
import random # random modulini import qilamiz

app = Flask(__name__)
# app.secret_key ni kuchliroq va noyob qiymatga o'zgartiring!
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'your-very-strong-secret-key-here-please-change-this-to-a-random-string')

logging.basicConfig(level=logging.INFO)

# Aniq CORS konfiguratsiyasi
# Faqat http://167.99.208.54:3000 dan kelgan so'rovlarga ruxsat beradi
CORS(app, supports_credentials=True, resources={r"/*": {"origins": "http://167.99.208.54:3000"}})

USERS_FILE = 'data/users.json'
WORDS_FILE = 'data/korean_words.json'
USER_WORDS_FILE = 'data/user_words.json'
TESTS_FILE = 'data/tests.json'
TOURNAMENTS_FILE = 'data/tournaments.json'

ADMIN_PASSWORD = os.environ.get('ADMIN_UPLOAD_PASSWORD', 'admin123')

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
  except Exception as e: # Xatolikni logga yozish uchun
      app.logger.error(f"Token verification failed: {e}")
      return None

PERFORMANCE_THRESHOLDS = [50, 200, 500, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 15000]

@app.route('/api/auth/register', methods=['POST'])
def register():
  data = request.json
  users = load_json(USERS_FILE)
  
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
      'mcq_time_limit': 5, # Yangi: standart MCQ vaqti
      'typing_time_limit': 20, # Yangi: standart yozish vaqti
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
      'best_performances': new_user['best_performances'],
      'mcq_time_limit': new_user['mcq_time_limit'], # Yangi
      'typing_time_limit': new_user['typing_time_limit'] # Yangi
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
              'best_performances': user.get('best_performances', {}),
              'mcq_time_limit': user.get('mcq_time_limit', 5), # Yangi
              'typing_time_limit': user.get('typing_time_limit', 20) # Yangi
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
              'learned_words': user.get('learned_words', []), # O'rgangan so'zlarni ham qaytaramiz
              'best_performances': user.get('best_performances', {}),
              'mcq_time_limit': user.get('mcq_time_limit', 5), # Yangi
              'typing_time_limit': user.get('typing_time_limit', 20) # Yangi
          })
  
  return jsonify({'error': 'User not found'}), 404

@app.route('/api/user/settings', methods=['POST'])
def update_user_settings():
  token = request.headers.get('Authorization', '').replace('Bearer ', '')
  user_id = verify_token(token)
  
  if not user_id:
      return jsonify({'error': 'Unauthorized'}), 401
  
  data = request.json
  mcq_time_limit = data.get('mcq_time_limit')
  typing_time_limit = data.get('typing_time_limit')

  users = load_json(USERS_FILE)
  user_found = False
  for user in users:
      if user['id'] == user_id:
          if mcq_time_limit is not None:
              user['mcq_time_limit'] = max(1, min(60, int(mcq_time_limit))) # 1-60 soniya oralig'ida
          if typing_time_limit is not None:
              user['typing_time_limit'] = max(1, min(120, int(typing_time_limit))) # 1-120 soniya oralig'ida
          user_found = True
          break
  
  if not user_found:
      return jsonify({'error': 'User not found'}), 404
  
  save_json(USERS_FILE, users)
  
  # Yangilangan foydalanuvchi ma'lumotlarini qaytarish
  updated_user = next((u for u in users if u['id'] == user_id), None)
  if updated_user:
      return jsonify({
          'mcq_time_limit': updated_user.get('mcq_time_limit', 5),
          'typing_time_limit': updated_user.get('typing_time_limit', 20)
      })
  return jsonify({'error': 'Failed to retrieve updated user settings'}), 500


@app.route('/api/words', methods=['GET'])
def get_words():
  words = load_json(WORDS_FILE)
  
  page = request.args.get('page', 1, type=int)
  limit = request.args.get('limit', 100, type=int)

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

@app.route('/api/words/random-in-range', methods=['GET'])
def get_random_words_in_range():
  token = request.headers.get('Authorization', '').replace('Bearer ', '')
  user_id = verify_token(token)
  
  if not user_id:
      return jsonify({'error': 'Unauthorized'}), 401

  start_id = request.args.get('start_id', type=int)
  end_id = request.args.get('end_id', type=int)
  count = request.args.get('count', type=int)

  if not all([start_id, end_id, count]):
      return jsonify({'error': 'Missing start_id, end_id, or count parameters'}), 400
  
  if start_id <= 0 or end_id < start_id or count <= 0:
      return jsonify({'error': 'Invalid range or count parameters'}), 400

  all_words = load_json(WORDS_FILE)
  users = load_json(USERS_FILE)
  
  current_user = next((u for u in users if u['id'] == user_id), None)
  if not current_user:
      return jsonify({'error': 'User not found'}), 404
  
  learned_word_ids = set(current_user.get('learned_words', []))

  words_in_range = [word for word in all_words if start_id <= word['id'] <= end_id]
  
  if not words_in_range:
      return jsonify({'error': 'No words found in the specified range'}), 404

  unlearned_words_in_range = [word for word in words_in_range if word['id'] not in learned_word_ids]
  learned_words_in_range = [word for word in words_in_range if word['id'] in learned_word_ids]

  random.shuffle(unlearned_words_in_range)
  random.shuffle(learned_words_in_range)

  selected_word_ids = []

  # Avval o'rganilmagan so'zlarni tanlash
  for word in unlearned_words_in_range:
      if len(selected_word_ids) < count:
          selected_word_ids.append(word['id'])
      else:
          break
  
  # Agar yetarli bo'lmasa, o'rganilgan so'zlardan tanlash
  for word in learned_words_in_range:
      if len(selected_word_ids) < count:
          selected_word_ids.append(word['id'])
      else:
          break
  
  random.shuffle(selected_word_ids) # Yakuniy ro'yxatni aralashtirish
  
  return jsonify(selected_word_ids)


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
  
  for word_id in add_word_ids:
      exists = any(uw['user_id'] == user_id and uw['word_id'] == word_id for uw in user_words)
      if not exists:
          user_words.append({
              'user_id': user_id,
              'word_id': word_id,
              'added_at': datetime.now().isoformat()
          })
          
  user_words = [uw for uw in user_words if not (uw['user_id'] == user_id and uw['word_id'] in remove_word_ids)]
  
  save_json(USER_WORDS_FILE, user_words)
  return jsonify({'success': True})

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
  stage = data.get('stage')
  answer = data.get('answer')
  is_correct = data.get('is_correct')
  
  tests = load_json(TESTS_FILE)
  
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
  
  test = None
  for t in tests:
      if t['id'] == test_id and t['user_id'] == user_id:
          test = t
          break
  
  if not test:
      return jsonify({'error': 'Test not found'}), 404
  
  user = None
  for u in users:
      if u['id'] == user_id:
          user = u
          break
  
  if not user:
      return jsonify({'error': 'User not found'}), 404

  points_earned_this_test = 0
  words_learned_in_this_test = []

  for answer_data in test['answers']:
      if answer_data['is_correct']:
          word_id = answer_data['word_id']
          if word_id not in user['learned_words']:
              user['learned_words'].append(word_id)
              points_earned_this_test += 1
              words_learned_in_this_test.append(word_id)
  
  mcq_answers = [a for a in test['answers'] if a['stage'] == 'MCQ']
  typing_answers = [a for a in test['answers'] if a['stage'] == 'TYPING']

  total_mcq_questions = len(mcq_answers)
  correct_mcq_answers = sum(1 for a in mcq_answers if a['is_correct'])
  mcq_percent = (correct_mcq_answers / total_mcq_questions * 100) if total_mcq_questions > 0 else 0

  total_typing_questions = len(typing_answers)
  correct_typing_answers = sum(1 for a in typing_answers if a['is_correct'])
  typing_percent = (correct_typing_answers / total_typing_questions * 100) if total_typing_questions > 0 else 0

  tested_word_ids = set(a['word_id'] for a in test['answers'])
  test_word_count = len(tested_word_ids)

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

  test['finished_at'] = datetime.now().isoformat()
  test['points'] = points_earned_this_test
  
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
  
  sorted_users = sorted(users, key=lambda x: x['total_points'], reverse=True)
  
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
                      "level": 1,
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
          
          existing_words = []
          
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

@app.route('/api/tournaments', methods=['POST'])
def create_tournament():
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    data = request.json
    name = data.get('name')
    range_start = data.get('range_start')
    range_end = data.get('range_end')
    random_selection = data.get('random_selection', False)
    random_count = data.get('random_count')

    if not all([name, range_start, range_end]):
        return jsonify({'error': 'Missing required fields'}), 400

    if not isinstance(range_start, int) or not isinstance(range_end, int) or range_start <= 0 or range_end < range_start:
        return jsonify({'error': 'Invalid word range'}), 400

    if random_selection and (not isinstance(random_count, int) or random_count <= 0):
        return jsonify({'error': 'Invalid random count for random selection'}), 400

    all_words = load_json(WORDS_FILE)
    words_in_range = [word for word in all_words if range_start <= word['id'] <= range_end]

    if not words_in_range:
        return jsonify({'error': 'No words found in the specified range'}), 404

    selected_words_for_tournament = []
    if random_selection:
        if random_count > len(words_in_range):
            return jsonify({'error': f'Random count ({random_count}) exceeds available words in range ({len(words_in_range)})'}), 400
        selected_words_for_tournament = random.sample(words_in_range, random_count)
    else:
        selected_words_for_tournament = words_in_range
    
    random.shuffle(selected_words_for_tournament) # Turnir so'zlarini aralashtirish

    tournaments = load_json(TOURNAMENTS_FILE)
    tournament_id = str(uuid.uuid4())

    new_tournament = {
        'id': tournament_id,
        'name': name,
        'host_id': user_id,
        'status': 'pending',
        'word_range_start': range_start,
        'word_range_end': range_end,
        'random_selection': random_selection,
        'random_count': random_count if random_selection else None,
        'words_list': [word['id'] for word in selected_words_for_tournament], # Faqat ID'larni saqlaymiz
        'participants': [],
        'created_at': datetime.now().isoformat(),
        'started_at': None,
        'finished_at': None
    }
    
    # Turnir yaratuvchisini avtomatik ravishda ishtirokchilar ro'yxatiga qo'shamiz
    new_tournament['participants'].append({
        'user_id': user_id,
        'joined_at': datetime.now().isoformat(),
        'status': 'pending', # Ishtirokchining turnirdagi holati
        'results': {
            'mcq_correct': 0,
            'typing_correct': 0,
            'total_time_ms': 0,
            'answers': [] # Har bir javobni saqlash uchun
        }
    })

    tournaments.append(new_tournament)
    save_json(TOURNAMENTS_FILE, tournaments)

    return jsonify({'success': True, 'tournament_id': tournament_id, 'tournament': new_tournament}), 201

@app.route('/api/tournaments', methods=['GET'])
def get_tournaments():
    # This endpoint will now return ALL tournaments,
    # and the frontend will filter based on user's context.
    tournaments = load_json(TOURNAMENTS_FILE)
    users = load_json(USERS_FILE)

    result = []
    for t in tournaments:
        host_username = next((u['username'] for u in users if u['id'] == t['host_id']), 'Noma\'lum')
        # Include participants list for frontend to check participation
        participants_info = [{'user_id': p['user_id'], 'status': p['status']} for p in t['participants']]
        result.append({
            'id': t['id'],
            'name': t['name'],
            'host_id': t['host_id'],
            'host_username': host_username,
            'status': t['status'],
            'participants_count': len(t['participants']),
            'created_at': t['created_at'],
            'started_at': t['started_at'],
            'finished_at': t['finished_at'],
            'participants': participants_info, # Include full participant list
            'words_list': t.get('words_list', []) # <--- BU QATOR QO'SHILDI
        })
    return jsonify(result)

@app.route('/api/tournaments/my', methods=['GET'])
def get_my_tournaments():
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    tournaments = load_json(TOURNAMENTS_FILE)
    users = load_json(USERS_FILE)

    my_hosted_tournaments = [t for t in tournaments if t['host_id'] == user_id]

    result = []
    for t in my_hosted_tournaments:
        host_username = next((u['username'] for u in users if u['id'] == t['host_id']), 'Noma\'lum')
        participants_info = [{'user_id': p['user_id'], 'status': p['status']} for p in t['participants']]
        result.append({
            'id': t['id'],
            'name': t['name'],
            'host_id': t['host_id'],
            'host_username': host_username,
            'status': t['status'],
            'participants_count': len(t['participants']),
            'created_at': t['created_at'],
            'started_at': t['started_at'],
            'finished_at': t['finished_at'],
            'participants': participants_info # Include full participant list
        })
    return jsonify(result)

@app.route('/api/tournaments/<tournament_id>/join', methods=['POST'])
def join_tournament(tournament_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    tournaments = load_json(TOURNAMENTS_FILE)
    tournament_found = False
    for t in tournaments:
        if t['id'] == tournament_id:
            tournament_found = True
            if t['status'] != 'pending':
                return jsonify({'error': 'Tournament is not in pending status'}), 400
            
            if any(p['user_id'] == user_id for p in t['participants']):
                return jsonify({'error': 'Already joined this tournament'}), 400
            
            t['participants'].append({
                'user_id': user_id,
                'joined_at': datetime.now().isoformat(),
                'status': 'pending',
                'results': {
                    'mcq_correct': 0,
                    'typing_correct': 0,
                    'total_time_ms': 0,
                    'answers': []
                }
            })
            break
    
    if not tournament_found:
        return jsonify({'error': 'Tournament not found'}), 404

    save_json(TOURNAMENTS_FILE, tournaments)
    return jsonify({'success': True})

@app.route('/api/tournaments/<tournament_id>/leave', methods=['POST'])
def leave_tournament(tournament_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    tournaments = load_json(TOURNAMENTS_FILE)
    tournament_found = False
    for i, t in enumerate(tournaments):
        if t['id'] == tournament_id:
            tournament_found = True
            if t['status'] != 'pending':
                return jsonify({'error': 'Cannot leave a tournament that is not pending'}), 400
            
            if t['host_id'] == user_id:
                # Agar host tark etsa, turnirni o'chiramiz
                tournaments.pop(i)
                save_json(TOURNAMENT_FILE, tournaments)
                return jsonify({'success': True, 'message': 'Tournament deleted as host left.'})
            else:
                # Oddiy ishtirokchi tark etsa
                initial_participants_count = len(t['participants'])
                t['participants'] = [p for p in t['participants'] if p['user_id'] != user_id]
                if len(t['participants']) == initial_participants_count:
                    return jsonify({'error': 'User not found in participants'}), 400
                break
    
    if not tournament_found:
        return jsonify({'error': 'Tournament not found'}), 404

    save_json(TOURNAMENTS_FILE, tournaments)
    return jsonify({'success': True})

@app.route('/api/tournaments/<tournament_id>/start', methods=['POST'])
def start_tournament(tournament_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    tournaments = load_json(TOURNAMENTS_FILE)
    tournament_found = False
    for t in tournaments:
        if t['id'] == tournament_id:
            tournament_found = True
            if t['host_id'] != user_id:
                return jsonify({'error': 'Only the host can start the tournament'}), 403
            
            if t['status'] != 'pending':
                return jsonify({'error': 'Tournament is not in pending status'}), 400
            
            if len(t['participants']) < 2:
                return jsonify({'error': 'At least 2 participants are required to start the tournament'}), 400
            
            t['status'] = 'started'
            t['started_at'] = datetime.now().isoformat()
            # Barcha ishtirokchilarning holatini 'playing' ga o'rnatamiz
            for p in t['participants']:
                p['status'] = 'playing'
            break
    
    if not tournament_found:
        return jsonify({'error': 'Tournament not found'}), 404

    save_json(TOURNAMENTS_FILE, tournaments)
    return jsonify({'success': True})

@app.route('/api/tournaments/<tournament_id>/delete', methods=['DELETE'])
def delete_tournament(tournament_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    tournaments = load_json(TOURNAMENTS_FILE)
    initial_count = len(tournaments)
    
    tournaments = [t for t in tournaments if not (t['id'] == tournament_id and t['host_id'] == user_id and t['status'] == 'pending')]
    
    if len(tournaments) == initial_count:
        return jsonify({'error': 'Tournament not found or not authorized to delete (must be host and pending)'}), 404

    save_json(TOURNAMENTS_FILE, tournaments)
    return jsonify({'success': True, 'message': 'Tournament deleted.'})

@app.route('/api/tournaments/<tournament_id>/words', methods=['GET'])
def get_tournament_words(tournament_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    tournaments = load_json(TOURNAMENTS_FILE)
    all_words = load_json(WORDS_FILE)

    tournament = next((t for t in tournaments if t['id'] == tournament_id), None)
    if not tournament:
        return jsonify({'error': 'Tournament not found'}), 404
    
    # Turnir boshlanganligini tekshirish
    if tournament['status'] != 'started' and tournament['status'] != 'finished': # <--- 'finished' holatini ham qo'shamiz
        return jsonify({'error': 'Tournament has not started or finished yet'}), 400

    # Ishtirokchi ekanligini tekshirish
    if not any(p['user_id'] == user_id for p in tournament['participants']):
        return jsonify({'error': 'Not a participant of this tournament'}), 403

    # Turnirning words_list'idagi ID'lar bo'yicha so'zlarni topamiz
    tournament_words_data = [word for word in all_words if word['id'] in tournament['words_list']]
    
    # words_list tartibini saqlash uchun
    ordered_words = sorted(tournament_words_data, key=lambda x: tournament['words_list'].index(x['id']))

    return jsonify(ordered_words)

@app.route('/api/tournaments/<tournament_id>/submit-result', methods=['POST'])
def submit_tournament_result(tournament_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    data = request.json
    mcq_correct = data.get('mcq_correct')
    typing_correct = data.get('typing_correct')
    total_time_ms = data.get('total_time_ms')
    answers = data.get('answers', []) # Har bir javobning detallari

    if not all([mcq_correct is not None, typing_correct is not None, total_time_ms is not None]):
        return jsonify({'error': 'Missing result data'}), 400

    tournaments = load_json(TOURNAMENTS_FILE)
    tournament_found = False
    for t in tournaments:
        if t['id'] == tournament_id:
            tournament_found = True
            if t['status'] != 'started':
                return jsonify({'error': 'Tournament is not in started status'}), 400
            
            participant_found = False
            for p in t['participants']:
                if p['user_id'] == user_id:
                    participant_found = True
                    if p['status'] == 'finished':
                        return jsonify({'error': 'You have already submitted results for this tournament'}), 400
                    
                    p['results']['mcq_correct'] = mcq_correct
                    p['results']['typing_correct'] = typing_correct
                    p['results']['total_time_ms'] = total_time_ms
                    p['results']['answers'] = answers # Javob detallarini saqlash
                    p['status'] = 'finished'
                    break
            
            if not participant_found:
                return jsonify({'error': 'You are not a participant of this tournament'}), 403
            
            # Barcha ishtirokchilar tugatganligini tekshiramiz
            all_participants_finished = all(p['status'] == 'finished' for p in t['participants'])
            if all_participants_finished:
                t['status'] = 'finished'
                t['finished_at'] = datetime.now().isoformat()
            break
    
    if not tournament_found:
        return jsonify({'error': 'Tournament not found'}), 404

    save_json(TOURNAMENTS_FILE, tournaments)
    return jsonify({'success': True})

@app.route('/api/tournaments/<tournament_id>/results', methods=['GET'])
def get_tournament_results(tournament_id):
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    user_id = verify_token(token)

    if not user_id:
        return jsonify({'error': 'Unauthorized'}), 401

    tournaments = load_json(TOURNAMENTS_FILE)
    users = load_json(USERS_FILE)
    all_words = load_json(WORDS_FILE)

    tournament = next((t for t in tournaments if t['id'] == tournament_id), None)
    if not tournament:
        return jsonify({'error': 'Tournament not found'}), 404
    
    if tournament['status'] != 'finished':
        return jsonify({'error': 'Tournament has not finished yet'}), 400

    # Ishtirokchi ekanligini tekshirish
    if not any(p['user_id'] == user_id for p in tournament['participants']):
        return jsonify({'error': 'Not a participant of this tournament'}), 403

    results_data = []
    for participant_entry in tournament['participants']:
        participant_user = next((u for u in users if u['id'] == participant_entry['user_id']), None)
        if participant_user:
            # Noto'g'ri javob berilgan so'zlarni aniqlash
            incorrect_words_details = []
            if participant_entry['results'] and participant_entry['results'].get('answers'):
                for ans in participant_entry['results']['answers']:
                    if not ans['is_correct']:
                        word_detail = next((w for w in all_words if w['id'] == ans['word_id']), None)
                        if word_detail:
                            incorrect_words_details.append({
                                'id': word_detail['id'],
                                'ko': word_detail['ko'],
                                'uz': word_detail['uz'],
                                'stage': ans['stage'],
                                'given_answer': ans['answer']
                            })

            results_data.append({
                'user_id': participant_entry['user_id'],
                'username': participant_user['username'],
                'mcq_correct': participant_entry['results'].get('mcq_correct', 0),
                'typing_correct': participant_entry['results'].get('typing_correct', 0),
                'total_time_ms': participant_entry['results'].get('total_time_ms', 0),
                'incorrect_words': incorrect_words_details
            })
    
    # Natijalarni tezlik bo'yicha saralash (kamroq vaqt tezroq)
    sorted_results = sorted(results_data, key=lambda x: x['total_time_ms'])

    return jsonify(sorted_results)

@app.errorhandler(500)
def internal_server_error(e):
  app.logger.exception("An internal server error occurred")
  return jsonify({'error': 'Internal server error', 'message': str(e)}), 500

if __name__ == '__main__':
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
          # Yangi vaqt chegaralarini qo'shish, agar mavjud bo'lmasa
          if 'mcq_time_limit' not in user:
              user['mcq_time_limit'] = 5
              updated_users = True
          if 'typing_time_limit' not in user:
              user['typing_time_limit'] = 20
              updated_users = True
      if updated_users:
          save_json(USERS_FILE, users_data)

  if not os.path.exists(USER_WORDS_FILE):
      save_json(USER_WORDS_FILE, [])
  
  if not os.path.exists(TESTS_FILE):
      save_json(TESTS_FILE, [])

  if not os.path.exists(TOURNAMENTS_FILE):
      save_json(TOURNAMENTS_FILE, [])
  
app.run(host='0.0.0.0', debug=True, port=5000)