-- ─────────────────────────────────────────────────────────────────────────────
-- AI Feature Schema Additions
-- Run AFTER the main schema.sql
-- All statements use IF NOT EXISTS — idempotent
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Conversations (inbox for incoming messages)
CREATE TABLE IF NOT EXISTS conversations (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  student_id      INT NULL,
  phone           VARCHAR(20) NOT NULL,
  status          ENUM('open','resolved','bot_handling','needs_review','needs_human') DEFAULT 'open',
  ai_confidence   FLOAT NULL,
  last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
  UNIQUE KEY uq_phone (phone),
  INDEX idx_status (status),
  INDEX idx_last_msg (last_message_at)
) ENGINE=InnoDB;

-- 2. Conversation messages
CREATE TABLE IF NOT EXISTS conversation_messages (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  direction       ENUM('inbound','outbound') NOT NULL,
  content         TEXT NOT NULL,
  sent_by         ENUM('student','bot','human') DEFAULT 'student',
  ai_confidence   FLOAT NULL,
  lead_score      INT NULL,
  lead_intent     VARCHAR(50) NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  INDEX idx_conv (conversation_id),
  INDEX idx_created (created_at)
) ENGINE=InnoDB;

-- 3. Contact engagement segments
CREATE TABLE IF NOT EXISTS contact_segments (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  student_id       INT NOT NULL UNIQUE,
  segment          ENUM('highly_engaged','moderately_engaged','at_risk','dormant','new') DEFAULT 'new',
  engagement_score FLOAT DEFAULT 0,
  delivery_rate    FLOAT DEFAULT 0,
  reply_rate       FLOAT DEFAULT 0,
  risk_score       FLOAT DEFAULT 0,
  last_calculated  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  INDEX idx_segment (segment),
  INDEX idx_risk (risk_score)
) ENGINE=InnoDB;

-- 4. Lead scores
CREATE TABLE IF NOT EXISTS lead_scores (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  student_id      INT NULL,
  conversation_id INT NOT NULL,
  phone           VARCHAR(20) NOT NULL,
  score           INT DEFAULT 0,
  intent          VARCHAR(50) DEFAULT 'cold',
  signals         JSON,
  summary         VARCHAR(500),
  scored_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  INDEX idx_score (score),
  INDEX idx_intent (intent),
  INDEX idx_scored_at (scored_at)
) ENGINE=InnoDB;

-- 5. AI Knowledge Base
CREATE TABLE IF NOT EXISTS ai_knowledge_base (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  title       VARCHAR(255) NOT NULL,
  content     TEXT NOT NULL,
  doc_type    ENUM('faq','policy','schedule','fees','general') DEFAULT 'general',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user (user_id),
  FULLTEXT idx_content (title, content)
) ENGINE=InnoDB;

-- 6. AI Audit Log (track usage and cost)
CREATE TABLE IF NOT EXISTS ai_audit_logs (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  feature     VARCHAR(50) NOT NULL,
  tokens_used INT DEFAULT 0,
  cost_usd    DECIMAL(10,6) DEFAULT 0,
  latency_ms  INT DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_date (user_id, created_at),
  INDEX idx_feature (feature)
) ENGINE=InnoDB;

-- 7. AI Usage limits per user
CREATE TABLE IF NOT EXISTS ai_usage (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  user_id               INT NOT NULL UNIQUE,
  plan                  ENUM('free','pro','business','enterprise') DEFAULT 'free',
  monthly_tokens_used   INT DEFAULT 0,
  monthly_gen_count     INT DEFAULT 0,
  reset_at              DATE NOT NULL DEFAULT (CURDATE()),
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. AI Templates (generated templates separate from manual ones)
ALTER TABLE templates
  ADD COLUMN IF NOT EXISTS ai_generated BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ai_goal      VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS ai_tone      VARCHAR(50) NULL;
