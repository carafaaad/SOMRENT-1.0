-- =====================================================
-- SOMRENT - Car Rental Platform Database Schema
-- MySQL 8.0+ Compatible
-- =====================================================

CREATE DATABASE IF NOT EXISTS somrent_db 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE somrent_db;

-- Companies Table
CREATE TABLE IF NOT EXISTS companies (
    id VARCHAR(10) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    location TEXT,
    verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Customers Table
CREATE TABLE IF NOT EXISTS customers (
    id VARCHAR(10) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Cars Table (with image storage)
CREATE TABLE IF NOT EXISTS cars (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category ENUM('sedan', 'suv', 'sports', 'luxury') NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    year INT NOT NULL,
    seats INT DEFAULT 5,
    transmission ENUM('Auto', 'Manual') DEFAULT 'Auto',
    fuel ENUM('Gasoline', 'Diesel', 'Hybrid', 'Electric') DEFAULT 'Gasoline',
    hp INT DEFAULT 300,
    image_seed VARCHAR(255),
    custom_image LONGBLOB,
    image_mime_type VARCHAR(50),
    company_id VARCHAR(10) NOT NULL,
    available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Bookings Table
CREATE TABLE IF NOT EXISTS bookings (
    id VARCHAR(10) PRIMARY KEY,
    customer_id VARCHAR(10) NOT NULL,
    car_id INT NOT NULL,
    company_id VARCHAR(10) NOT NULL,
    pickup_date DATE NOT NULL,
    return_date DATE NOT NULL,
    status ENUM('upcoming', 'completed', 'cancelled') DEFAULT 'upcoming',
    total DECIMAL(10,2) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Favorites Table
CREATE TABLE IF NOT EXISTS favorites (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id VARCHAR(10) NOT NULL,
    car_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE,
    UNIQUE KEY unique_favorite (customer_id, car_id)
) ENGINE=InnoDB;

-- Indexes
CREATE INDEX idx_cars_company ON cars(company_id);
CREATE INDEX idx_cars_category ON cars(category);
CREATE INDEX idx_bookings_customer ON bookings(customer_id);
CREATE INDEX idx_bookings_company ON bookings(company_id);

-- Sample Data
INSERT INTO companies (id, name, email, password, location, verified) VALUES
('c1', 'SpeedRent LLC', 'speed@rent.com', '$2b$10$hashedpass123', 'Downtown NYC', TRUE),
('c2', 'LuxAuto Premium', 'luxauto@rent.com', '$2b$10$hashedpass123', 'Beverly Hills, CA', TRUE),
('c3', 'CityDrive Co.', 'city@rent.com', '$2b$10$hashedpass123', 'Chicago, IL', TRUE);

INSERT INTO customers (id, name, email, password, phone) VALUES
('u1', 'James Mitchell', 'james@email.com', '$2b$10$hashedpass123', '+1 555-0101'),
('u2', 'Sarah Reynolds', 'sarah@email.com', '$2b$10$hashedpass123', '+1 555-0102');

INSERT INTO cars (name, category, price, year, seats, transmission, fuel, hp, image_seed, company_id, available) VALUES
('Mercedes-Benz S-Class', 'sedan', 180.00, 2024, 5, 'Auto', 'Hybrid', 429, 'mercedes-sclass-black', 'c1', TRUE),
('BMW 7 Series', 'sedan', 165.00, 2024, 5, 'Auto', 'Gasoline', 375, 'bmw-7-sedan', 'c1', TRUE),
('Audi A8 L', 'sedan', 155.00, 2023, 5, 'Auto', 'Hybrid', 335, 'audi-a8-luxury', 'c2', TRUE),
('Range Rover Autobiography', 'suv', 280.00, 2024, 5, 'Auto', 'Diesel', 530, 'range-rover-black', 'c2', TRUE),
('Porsche Cayenne Turbo GT', 'suv', 320.00, 2024, 5, 'Auto', 'Gasoline', 631, 'porsche-cayenne-gt', 'c3', TRUE),
('Mercedes-AMG G 63', 'suv', 350.00, 2024, 5, 'Auto', 'Gasoline', 577, 'g63-amg-brabus', 'c3', TRUE),
('Porsche 911 Turbo S', 'sports', 450.00, 2024, 2, 'Auto', 'Gasoline', 640, 'porsche-911-turbo', 'c2', TRUE),
('Mercedes-AMG GT', 'sports', 380.00, 2024, 2, 'Auto', 'Gasoline', 577, 'amg-gt-coupe', 'c1', TRUE),
('Chevrolet Corvette Z06', 'sports', 350.00, 2024, 2, 'Auto', 'Gasoline', 670, 'corvette-z06-red', 'c3', TRUE),
('Rolls-Royce Ghost', 'luxury', 650.00, 2024, 5, 'Auto', 'Gasoline', 563, 'rolls-royce-ghost', 'c2', TRUE),
('Bentley Continental GT', 'luxury', 550.00, 2024, 4, 'Auto', 'Gasoline', 650, 'bentley-continental-green', 'c1', TRUE),
('Lamborghini Urus', 'luxury', 700.00, 2024, 5, 'Auto', 'Gasoline', 657, 'lamborghini-urus-yellow', 'c2', TRUE);

INSERT INTO bookings (id, customer_id, car_id, company_id, pickup_date, return_date, status, total) VALUES
('b1', 'u1', 1, 'c1', '2025-02-10', '2025-02-14', 'completed', 720.00),
('b2', 'u2', 7, 'c2', '2025-02-15', '2025-02-17', 'completed', 900.00),
('b3', 'u1', 4, 'c2', '2025-03-01', '2025-03-05', 'upcoming', 1120.00);

SELECT '✅ SOMRENT Database Created Successfully!' as status;