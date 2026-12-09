DROP TABLE IF EXISTS notifications, reports, contact_requests, blood_requests, donors, users CASCADE;
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  phone VARCHAR(20) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(10) NOT NULL CHECK (role IN ('donor','recipient','admin')),
  governorate VARCHAR(60) NOT NULL,
  city VARCHAR(60) NOT NULL,
  blood_type VARCHAR(3) NOT NULL CHECK (blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE donors (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  available BOOLEAN DEFAULT TRUE,
  share_phone BOOLEAN DEFAULT FALSE,
  last_donation DATE,
  notes TEXT
);
CREATE TABLE blood_requests (
  id SERIAL PRIMARY KEY,
  requester_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  patient_name VARCHAR(120) NOT NULL,
  blood_type VARCHAR(3) NOT NULL,
  units INT NOT NULL CHECK (units BETWEEN 1 AND 20),
  hospital VARCHAR(160) NOT NULL,
  governorate VARCHAR(60) NOT NULL,
  city VARCHAR(60) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  urgency VARCHAR(10) NOT NULL CHECK (urgency IN ('normal','urgent','critical')),
  description TEXT,
  status VARCHAR(10) DEFAULT 'open' CHECK (status IN ('open','fulfilled','closed')),
  verified BOOLEAN DEFAULT FALSE,
  hidden BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE contact_requests (
  id SERIAL PRIMARY KEY,
  donor_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id INT REFERENCES blood_requests(id) ON DELETE SET NULL,
  message TEXT,
  status VARCHAR(10) DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE reports (
  id SERIAL PRIMARY KEY,
  request_id INT NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
  reporter_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (request_id, reporter_id)
);
CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_users_search ON users (blood_type, governorate, city);
CREATE INDEX idx_req_search ON blood_requests (blood_type, governorate, status);