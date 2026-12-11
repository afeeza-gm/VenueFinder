-- Karnataka Initial Verified Venue Collection (18 Venues)
-- Target Tables: vf_halls, vf_time_slots, vf_facilities
-- Safe to run directly in Hostinger phpMyAdmin -> SQL tab (uses INSERT IGNORE)

START TRANSACTION;

-- ============================================================================
-- 1. VENUES (vf_halls)
-- ============================================================================

INSERT IGNORE INTO vf_halls (
  id, name, location, address, capacity, description, rules,
  contact_phone, contact_email, image_url,
  commission_percentage, advance_percentage, cleaning_deposit_paise
) VALUES
-- Bengaluru
(
  'hall-cariappa-convention',
  'Field Marshal K. M. Cariappa Convention Centre',
  'Vasanth Nagar, Bengaluru',
  'Kodava Samaja, Vasanth Nagar, Bengaluru, Karnataka',
  600,
  'Convention centre operated by Kodava Samaja Bengaluru featuring 600-seat hall capacity, a 400-person dining area, and 6 guest rooms.',
  '1. Premises must be vacated within the booked slot window.\n2. Music volume limits apply after 10:00 PM per civic guidelines.\n3. Confirm final catering, dining, and guest room terms with Kodava Samaja Bengaluru.',
  '080-22260188',
  'kodavasamajablr@gmail.com',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-thimayya-hall',
  'General K. S. Thimayya Community Hall',
  'Vasanth Nagar, Bengaluru',
  'Kodava Samaja, Vasanth Nagar, Bengaluru, Karnataka',
  100,
  'Community hall operated by Kodava Samaja Bengaluru with 100-seat capacity, dining space, and kitchen facilities. Indicative one-day non-member rate: ₹73,720.',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm member vs non-member tariff and kitchen rules with Kodava Samaja Bengaluru.',
  'Confirm with venue',
  'kodavasamajablr@gmail.com',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-cauvery-cultural',
  'Sree Cauvery Cultural Centre',
  'Vasanth Nagar, Bengaluru',
  'Kodava Samaja, Vasanth Nagar, Bengaluru, Karnataka',
  50,
  'Intimate gathering and meeting venue at Kodava Samaja Bengaluru with seating capacity up to 50 guests.',
  '1. Suitable for small gatherings and meetings up to 50 guests.\n2. Confirm tariff and slot timings with Kodava Samaja Bengaluru.',
  'Confirm with venue',
  'kodavasamajablr@gmail.com',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),

-- Mangaluru
(
  'hall-kudmul-town-hall',
  'Kudmul Rangarao Town Hall',
  'Hampankatta, Mangaluru',
  'Hampankatta, Mangaluru, Dakshina Kannada, Karnataka',
  2000,
  'Public auditorium and convention centre managed under Mangaluru City Corporation (MCC) with 2,000 capacity. Published rent: ₹75,000 with 50% advance.',
  '1. 50% advance required per MCC guidelines.\n2. Confirm phone, email, and civic auditorium compliance directly with MCC.',
  'Confirm with MCC',
  'confirm-mcc@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  50.00,
  500000
),
(
  'hall-tma-pai-mangaluru',
  'TMA Pai International Convention Centre',
  'MG Road, Kodailbail, Mangaluru',
  'MG Road, Kodailbail, Mangaluru, Dakshina Kannada, Karnataka',
  1000,
  'Major convention centre in Kodailbail, Mangaluru. Public rating: 4.5/5 (4,081 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact seating capacity, tariff, and contact details with venue management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-father-muller',
  'Father Muller Convention Center',
  'Kankanady, Mangaluru',
  'Kankanady, Mangaluru, Dakshina Kannada, Karnataka',
  1750,
  'Large convention centre in Kankanady, Mangaluru with approximately 1,750 guest capacity. Public rating: 4.5/5 (1,299 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm final tariff, institutional guidelines, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-sanghaniketan',
  'Sanghaniketan Hall Mangalore',
  'Mannagudda Road, Mangaluru',
  'Mannagudda Road, Mangaluru, Dakshina Kannada, Karnataka',
  500,
  'Well-known auditorium on Mannagudda Road, Mangaluru. Public rating: 4.6/5 (1,796 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and booking desk contact with venue management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-milagres-hall',
  'Milagres Hall Complex',
  'Hampankatta, Mangaluru',
  'Hampankatta, Mangaluru, Dakshina Kannada, Karnataka',
  500,
  'Multi-hall complex in Hampankatta, Mangaluru equipped with air-conditioning and power backup. Public rating: 4.4/5 (565 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm individual hall capacities, tariffs, and management contact details.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),

-- Udupi and Manipal
(
  'hall-aroor-memorial',
  'Sri Aroor Lakshminarayana Rao Memorial Hall',
  'Ajjarkad, Udupi',
  'Ajjarkad, Udupi, Karnataka',
  500,
  'Popular auditorium located in Ajjarkad, Udupi. Public rating: 4.5/5 (495 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with venue management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-kediyoor-banquet',
  'Kediyoor Banquet Udupi',
  'Brahmagiri, Udupi',
  'Brahmagiri, Udupi, Karnataka',
  500,
  'Banquet hall in Brahmagiri, Udupi. Public rating: 5.0/5 (311 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, catering/tariff packages, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-amrith-garden',
  'Amrith Garden',
  'Ambagilu, Udupi',
  'Ambagilu, Udupi, Karnataka',
  500,
  'Convention centre in Ambagilu, Udupi. Public rating: 4.6/5 (1,587 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with venue management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),

-- Mysuru
(
  'hall-karnataka-police-bhavana',
  'Karnataka Police Bhavana',
  'JC Nagar, Mysuru',
  'JC Nagar, Mysuru, Karnataka',
  500,
  'Convention and banquet hall in JC Nagar, Mysuru featuring multiple halls. Public rating: 4.4/5 (1,773 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm hall selection, capacity, tariff, and official booking contact.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),

-- Hubballi and Belagavi
(
  'hall-gujarat-bhavan-hubballi',
  'Gujarat Bhavan Hubballi',
  'Deshpande Nagar, Hubballi',
  'Deshpande Nagar, Hubballi, Karnataka',
  500,
  'Community and marriage hall in Deshpande Nagar, Hubballi. Public rating: 4.1/5.',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-roopali-belagavi',
  'Roopali Convention Center',
  'Old PB Road, Belagavi',
  'Old PB Road, Belagavi, Karnataka',
  500,
  'Banquet hall located on Old PB Road, Belagavi. Public rating: 4.3/5.',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-kptcl-belagavi',
  'KPTCL Samudaya Bhavan Belagavi',
  'Shivabasava Nagar, Belagavi',
  'Shivabasava Nagar, Belagavi, Karnataka',
  500,
  'Community and convention hall in Shivabasava Nagar, Belagavi. Public rating: 4.1/5 (1,247 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),

-- Shivamogga, Davanagere and Tumakuru
(
  'hall-sarji-shivamogga',
  'Sarji Convention Hall',
  'Navule, Shivamogga',
  'Navule, Shivamogga, Karnataka',
  500,
  'Convention hall in Navule, Shivamogga. Public rating: 4.5/5 (3,510 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-bapuji-davanagere',
  'Bapuji Bank Samudaya Bhavana',
  'Shamanur Road, Davanagere',
  'Shamanur Road, Davanagere, Karnataka',
  500,
  'Samudaya bhavana on Shamanur Road, Davanagere. Public rating: 4.3/5 (2,411 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
),
(
  'hall-star-tumakuru',
  'STAR Conventional Hall',
  'Sadashivanagar, Tumakuru',
  'Sadashivanagar, Tumakuru, Karnataka',
  500,
  'Convention hall in Sadashivanagar, Tumakuru. Public rating: 4.4/5 (1,182 reviews).',
  '1. Premises must be vacated within the booked slot window.\n2. Confirm exact capacity, tariff, and contact details with management.',
  'Confirm with venue',
  'pending@venuefinder.local',
  'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
  10.00,
  25.00,
  500000
);

-- ============================================================================
-- 2. TIME SLOTS (vf_time_slots)
--    Exact prices in paise where published; 0 for venues pending tariff confirmation.
-- ============================================================================

INSERT IGNORE INTO vf_time_slots (id, hall_id, label, start_time, end_time, base_price_paise) VALUES
('slot-cariappa-fullday',       'hall-cariappa-convention',     'Full Day Convention Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-thimayya-fullday',       'hall-thimayya-hall',           'One-Day Non-Member Rate (8:00 AM – 10:00 PM)',  '08:00', '22:00', 7372000),
('slot-cauvery-fullday',        'hall-cauvery-cultural',        'Full Day Meeting / Gathering (Confirm Tariff)', '08:00', '22:00', 0),
('slot-kudmul-fullday',         'hall-kudmul-town-hall',        'Full Day Public Rent (8:00 AM – 10:00 PM)',     '08:00', '22:00', 7500000),
('slot-tma-pai-fullday',        'hall-tma-pai-mangaluru',       'Full Day Convention Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-father-muller-fullday',  'hall-father-muller',           'Full Day Convention Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-sanghaniketan-fullday',  'hall-sanghaniketan',           'Full Day Auditorium Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-milagres-fullday',       'hall-milagres-hall',           'Full Day Hall Slot (Confirm Tariff)',             '08:00', '22:00', 0),
('slot-aroor-fullday',          'hall-aroor-memorial',          'Full Day Auditorium Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-kediyoor-fullday',       'hall-kediyoor-banquet',        'Full Day Banquet Slot (Confirm Tariff)',          '08:00', '22:00', 0),
('slot-amrith-fullday',         'hall-amrith-garden',           'Full Day Convention Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-police-bhavana-fullday', 'hall-karnataka-police-bhavana','Full Day Hall Slot (Confirm Tariff)',             '08:00', '22:00', 0),
('slot-gujarat-bhavan-fullday', 'hall-gujarat-bhavan-hubballi', 'Full Day Hall Slot (Confirm Tariff)',             '08:00', '22:00', 0),
('slot-roopali-fullday',        'hall-roopali-belagavi',        'Full Day Banquet Slot (Confirm Tariff)',          '08:00', '22:00', 0),
('slot-kptcl-fullday',          'hall-kptcl-belagavi',          'Full Day Convention Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-sarji-fullday',          'hall-sarji-shivamogga',        'Full Day Convention Slot (Confirm Tariff)',       '08:00', '22:00', 0),
('slot-bapuji-fullday',         'hall-bapuji-davanagere',       'Full Day Hall Slot (Confirm Tariff)',             '08:00', '22:00', 0),
('slot-star-fullday',           'hall-star-tumakuru',           'Full Day Convention Slot (Confirm Tariff)',       '08:00', '22:00', 0);

-- ============================================================================
-- 3. FACILITIES (vf_facilities)
-- ============================================================================

INSERT IGNORE INTO vf_facilities (id, hall_id, name, description) VALUES
-- Field Marshal K. M. Cariappa Convention Centre
('fac-cariappa-1', 'hall-cariappa-convention', 'Dining Hall (400 Capacity)', 'Dedicated dining facility accommodating up to 400 people'),
('fac-cariappa-2', 'hall-cariappa-convention', '6 Guest Rooms', 'On-site guest accommodation rooms'),

-- General K. S. Thimayya Community Hall
('fac-thimayya-1', 'hall-thimayya-hall', 'Dining Hall', 'Dining area available for guests'),
('fac-thimayya-2', 'hall-thimayya-hall', 'Kitchen Facility', 'On-site kitchen available for event catering'),

-- Sree Cauvery Cultural Centre
('fac-cauvery-1', 'hall-cauvery-cultural', 'Meeting & Cultural Space', 'Suitable for small gatherings and meetings up to 50 guests'),

-- Kudmul Rangarao Town Hall
('fac-kudmul-1', 'hall-kudmul-town-hall', '2,000-Seat Public Auditorium', 'Large-scale civic auditorium and convention hall'),

-- TMA Pai International Convention Centre
('fac-tma-pai-1', 'hall-tma-pai-mangaluru', 'Convention Centre Facilities', 'International-grade convention venue in central Mangaluru'),

-- Father Muller Convention Center
('fac-father-muller-1', 'hall-father-muller', 'Large Convention Hall (~1,750)', 'Spacious convention hall accommodating approximately 1,750 guests'),

-- Sanghaniketan Hall Mangalore
('fac-sanghaniketan-1', 'hall-sanghaniketan', 'Auditorium Seating', 'Dedicated auditorium space on Mannagudda Road'),

-- Milagres Hall Complex
('fac-milagres-1', 'hall-milagres-hall', 'Multiple Halls', 'Multiple configurable event halls within the complex'),
('fac-milagres-2', 'hall-milagres-hall', 'Air Conditioning', 'Air-conditioned hall spaces'),
('fac-milagres-3', 'hall-milagres-hall', 'Power Backup', 'Uninterrupted power backup available'),

-- Sri Aroor Lakshminarayana Rao Memorial Hall
('fac-aroor-1', 'hall-aroor-memorial', 'Auditorium Hall', 'Civic and community auditorium in Ajjarkad, Udupi'),

-- Kediyoor Banquet Udupi
('fac-kediyoor-1', 'hall-kediyoor-banquet', 'Banquet Hall', 'Dedicated banquet hall for receptions and gatherings'),

-- Amrith Garden
('fac-amrith-1', 'hall-amrith-garden', 'Convention Centre', 'Convention venue in Ambagilu, Udupi'),

-- Karnataka Police Bhavana
('fac-police-bhavana-1', 'hall-karnataka-police-bhavana', 'Multiple Halls', 'Multiple convention and banquet halls available'),

-- Gujarat Bhavan Hubballi
('fac-gujarat-bhavan-1', 'hall-gujarat-bhavan-hubballi', 'Community & Marriage Hall', 'Suitable for weddings and community events'),

-- Roopali Convention Center
('fac-roopali-1', 'hall-roopali-belagavi', 'Banquet Hall', 'Banquet and convention space on Old PB Road'),

-- KPTCL Samudaya Bhavan Belagavi
('fac-kptcl-1', 'hall-kptcl-belagavi', 'Community & Convention Hall', 'Spacious samudaya bhavan in Shivabasava Nagar'),

-- Sarji Convention Hall
('fac-sarji-1', 'hall-sarji-shivamogga', 'Convention Hall', 'Large convention venue in Navule, Shivamogga'),

-- Bapuji Bank Samudaya Bhavana
('fac-bapuji-1', 'hall-bapuji-davanagere', 'Samudaya Bhavana', 'Community & event hall on Shamanur Road, Davanagere'),

-- STAR Conventional Hall
('fac-star-1', 'hall-star-tumakuru', 'Convention Hall', 'Convention hall in Sadashivanagar, Tumakuru');

COMMIT;
