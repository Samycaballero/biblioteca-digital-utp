-- ==============================================================================
-- INICIALIZACIÓN DE LA BASE DE DATOS: biblioteca_db
-- Motor: PostgreSQL 17.2
-- Patrón: Database per Service vía Esquemas Aislados
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Creación de esquemas dedicados para cada microservicio
CREATE SCHEMA IF NOT EXISTS auth_schema;
CREATE SCHEMA IF NOT EXISTS catalog_schema;
CREATE SCHEMA IF NOT EXISTS loans_schema;

-- ==============================================================================
-- 1. ESQUEMA DE AUTENTICACIÓN (auth_schema)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS auth_schema.roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS auth_schema.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id INT NOT NULL REFERENCES auth_schema.roles(id) ON DELETE RESTRICT,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Inserción de roles base
INSERT INTO auth_schema.roles (name, description)
VALUES
    ('ADMIN', 'Administrador del sistema con control total'),
    ('STUDENT', 'Usuario lector con permisos de consulta y préstamo')
ON CONFLICT (name) DO NOTHING;

-- ==============================================================================
-- 2. ESQUEMA DE CATÁLOGO (catalog_schema)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS catalog_schema.categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS catalog_schema.authors (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(200) NOT NULL,
    biography TEXT
);

CREATE TABLE IF NOT EXISTS catalog_schema.books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id INT NOT NULL REFERENCES catalog_schema.categories(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    isbn VARCHAR(20) UNIQUE,
    publication_year INT NOT NULL,
    publisher VARCHAR(150),
    description TEXT,
    cover_image_key VARCHAR(255),
    file_object_key VARCHAR(255) UNIQUE NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS catalog_schema.book_authors (
    book_id UUID NOT NULL REFERENCES catalog_schema.books(id) ON DELETE CASCADE,
    author_id INT NOT NULL REFERENCES catalog_schema.authors(id) ON DELETE RESTRICT,
    PRIMARY KEY (book_id, author_id)
);

CREATE INDEX IF NOT EXISTS idx_books_title ON catalog_schema.books(title);

-- ==============================================================================
-- 3. ESQUEMA DE PRÉSTAMOS Y AUDITORÍA (loans_schema)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS loans_schema.loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    book_id UUID NOT NULL,
    loan_date TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expiration_date TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ip_address VARCHAR(45),
    user_agent VARCHAR(255)
);

CREATE INDEX IF NOT EXISTS idx_loans_user_id ON loans_schema.loans(user_id);
CREATE INDEX IF NOT EXISTS idx_loans_book_id ON loans_schema.loans(book_id);
