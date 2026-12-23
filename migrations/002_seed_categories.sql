-- Adds the 7 toolkit categories, so every environment has the same ones.

-- Up Migration

INSERT INTO categories (sort_order, slug, title, description) VALUES
  (1, 'ai-agent-packs', 'AI Coding Agent Rule & Skill Packs',
    'Rules files, skills and review prompts for AI coding agents.'),
  (2, 'database-seeds', 'Database Seed & Mock Data Packs',
    'Ready-to-import SQL, JSON and CSV data with realistic relationships.'),
  (3, 'devops-configs', 'DevOps & CI/CD Config Packs',
    'GitHub Actions workflows, Dockerfiles, Compose files and lint configs.'),
  (4, 'test-suites', 'Test Suites & API Collections',
    'Jest templates, Postman and Bruno collections, and edge-case payloads.'),
  (5, 'email-and-error-pages', 'Responsive HTML Email & Error Page Kits',
    'Transactional emails plus 404, 500 and maintenance pages.'),
  (6, 'checklists-and-playbooks', 'Developer Checklists & Playbooks',
    'Practical checklists for security, webhooks, rate limits and backups.'),
  (7, 'utility-modules', 'Small Drop-In Utility Modules',
    'Small, tested helpers you can copy straight into a project.');

-- Down Migration

DELETE FROM categories WHERE slug IN (
  'ai-agent-packs',
  'database-seeds',
  'devops-configs',
  'test-suites',
  'email-and-error-pages',
  'checklists-and-playbooks',
  'utility-modules'
);
