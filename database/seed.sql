-- =====================================================================
--  LINFA - Dati di esempio
--  Da eseguire DOPO schema.sql
-- =====================================================================

-- Super-user della cassa
--   utente:   cassa
--   password: linfa2026   (salvata cifrata con bcrypt, non in chiaro)
INSERT INTO staff_users (username, password_hash) VALUES
('cassa', '$2a$10$Ti1qGNJhZxhtZBubxJShqe1qZplK2Czo2PxZ3mY5ka8M9EMOnYnCG');

-- Clienti di prova per il sito clienti (password per entrambi: cliente2026)
-- Sono due, così si può provare anche il conto "alla genovese"
INSERT INTO customers (first_name, last_name, email, password_hash, preferred_lang, privacy_accepted_at) VALUES
('Mario', 'Rossi',  'cliente@linfa.it',  '$2a$10$wvIgEILPNl2uwlhZzCYCUekZdFu3Tt6FXnekHsWAOcpAu.nrVlfWW', 'it', datetime('now', 'localtime')),
('Giulia', 'Verdi', 'cliente2@linfa.it', '$2a$10$NCAgXto8pxlHC1bhqVIv2u8gCQKRO.mGpbbsgIo9MkZksqqo.lo4C', 'it', datetime('now', 'localtime'));

-- I 10 tavoli interni
INSERT INTO restaurant_tables (number, seats) VALUES
(1, 2), (2, 2), (3, 4), (4, 4), (5, 4),
(6, 4), (7, 6), (8, 6), (9, 8), (10, 8);

-- I 3 reparti
INSERT INTO departments (id, code, name_it, name_en) VALUES
(1, 'pizzeria',   'Pizzeria',   'Pizzeria'),
(2, 'ristorante', 'Ristorante', 'Kitchen'),
(3, 'bar',        'Bar',        'Bar');

-- Una stampante di rete per reparto (gli indirizzi IP sono di esempio)
INSERT INTO printer_configurations (department_id, name, ip_address) VALUES
(1, 'Stampante Pizzeria',   '192.168.1.51'),
(2, 'Stampante Ristorante', '192.168.1.52'),
(3, 'Stampante Bar',        '192.168.1.53');

-- Metodi di pagamento
INSERT INTO payment_methods (code, name, electronic) VALUES
('contanti', 'Contanti',          FALSE),
('debito',   'Carta di debito',   TRUE),
('credito',  'Carta di credito',  TRUE),
('satispay', 'Satispay',          TRUE);

-- Registratore telematico simulato
INSERT INTO fiscal_devices (name, model, serial) VALUES
('Registratore telematico', 'RT SIMULATO (didattico)', 'SIM-000001');

-- ---------------------------------------------------------------------
-- MENÙ (massimo 10 prodotti per reparto)
-- Le caratteristiche "senza glutine" e "piccante" sono impostate in fondo al file
-- ---------------------------------------------------------------------

-- PIZZERIA (reparto 1)
INSERT INTO products (id, department_id, price, sort_order) VALUES
(1, 1, 6.50, 1), (2, 1, 8.50, 2), (3, 1, 9.00, 3), (4, 1, 9.50, 4),
(5, 1, 8.00, 5), (6, 1, 10.00, 6), (7, 1, 9.00, 7), (8, 1, 7.50, 8);

INSERT INTO product_translations (product_id, lang, name, description) VALUES
(1, 'it', 'Marinara', 'Pomodoro San Marzano, aglio, origano, olio extravergine'),
(1, 'en', 'Marinara', 'San Marzano tomato, garlic, oregano, extra virgin olive oil'),
(2, 'it', 'Margherita vegana', 'Pomodoro, mozzarella di anacardi, basilico'),
(2, 'en', 'Vegan Margherita', 'Tomato, cashew mozzarella, basil'),
(3, 'it', 'Ortolana', 'Pomodoro, zucchine, melanzane e peperoni grigliati'),
(3, 'en', 'Garden pizza', 'Tomato, grilled courgettes, aubergines and peppers'),
(4, 'it', 'Funghi e tartufo', 'Crema di funghi porcini, champignon, olio al tartufo'),
(4, 'en', 'Mushroom & truffle', 'Porcini cream, champignon mushrooms, truffle oil'),
(5, 'it', 'Diavola vegetale', 'Pomodoro, salamino vegetale piccante, peperoncino'),
(5, 'en', 'Plant-based Diavola', 'Tomato, spicy plant-based salami, chilli'),
(6, 'it', 'LINFA', 'Pesto di basilico, pomodorini, tofu affumicato, rucola'),
(6, 'en', 'LINFA', 'Basil pesto, cherry tomatoes, smoked tofu, rocket'),
(7, 'it', 'Patate e rosmarino', 'Patate al forno, rosmarino, cipolla rossa'),
(7, 'en', 'Potato & rosemary', 'Roast potatoes, rosemary, red onion'),
(8, 'it', 'Focaccia', 'Focaccia al rosmarino e sale grosso'),
(8, 'en', 'Focaccia', 'Rosemary and sea salt focaccia');

-- RISTORANTE (reparto 2)
INSERT INTO products (id, department_id, price, sort_order) VALUES
(11, 2, 7.00, 1), (12, 2, 11.00, 2), (13, 2, 12.00, 3), (14, 2, 13.50, 4),
(15, 2, 9.00, 5), (16, 2, 5.50, 6), (17, 2, 6.00, 7);

INSERT INTO product_translations (product_id, lang, name, description) VALUES
(11, 'it', 'Bruschette miste', 'Pane tostato con pomodoro, paté di olive e crema di ceci'),
(11, 'en', 'Mixed bruschetta', 'Toasted bread with tomato, olive pâté and chickpea cream'),
(12, 'it', 'Carbonara vegana', 'Spaghetti, tofu affumicato, crema di zucca e curcuma'),
(12, 'en', 'Vegan carbonara', 'Spaghetti, smoked tofu, pumpkin and turmeric cream'),
(13, 'it', 'Lasagna di verdure', 'Ragù di lenticchie, besciamella vegetale'),
(13, 'en', 'Vegetable lasagne', 'Lentil ragù, plant-based béchamel'),
(14, 'it', 'Burger LINFA', 'Burger di ceci e barbabietola, patate al forno'),
(14, 'en', 'LINFA burger', 'Chickpea and beetroot burger, roast potatoes'),
(15, 'it', 'Insalata della casa', 'Misticanza, quinoa, avocado, semi tostati'),
(15, 'en', 'House salad', 'Mixed leaves, quinoa, avocado, toasted seeds'),
(16, 'it', 'Patatine al forno', 'Patate al forno con paprika dolce'),
(16, 'en', 'Baked fries', 'Oven-baked potatoes with sweet paprika'),
(17, 'it', 'Tiramisù vegano', 'Savoiardi vegani, caffè, crema di anacardi'),
(17, 'en', 'Vegan tiramisu', 'Vegan ladyfingers, coffee, cashew cream');

-- BAR (reparto 3)
INSERT INTO products (id, department_id, price, sort_order) VALUES
(21, 3, 2.00, 1), (22, 3, 3.00, 2), (23, 3, 5.50, 3), (24, 3, 5.00, 4),
(25, 3, 4.00, 5), (26, 3, 1.50, 6), (27, 3, 6.00, 7), (28, 3, 18.00, 8);

INSERT INTO product_translations (product_id, lang, name, description) VALUES
(21, 'it', 'Acqua naturale 75cl', 'Bottiglia in vetro'),
(21, 'en', 'Still water 75cl', 'Glass bottle'),
(22, 'it', 'Acqua frizzante 75cl', 'Bottiglia in vetro'),
(22, 'en', 'Sparkling water 75cl', 'Glass bottle'),
(23, 'it', 'Birra artigianale', 'Bionda non filtrata 33cl'),
(23, 'en', 'Craft beer', 'Unfiltered blonde ale 33cl'),
(24, 'it', 'Kombucha', 'Fermentata allo zenzero'),
(24, 'en', 'Kombucha', 'Ginger fermented tea'),
(25, 'it', 'Succo bio', 'Mela, carota e limone'),
(25, 'en', 'Organic juice', 'Apple, carrot and lemon'),
(26, 'it', 'Caffè espresso', 'Miscela 100% arabica'),
(26, 'en', 'Espresso', '100% arabica blend'),
(27, 'it', 'Calice di vino', 'Rosso o bianco, vino vegano certificato'),
(27, 'en', 'Glass of wine', 'Red or white, certified vegan wine'),
(28, 'it', 'Bottiglia di vino', 'Rosso o bianco, vino vegano certificato'),
(28, 'en', 'Bottle of wine', 'Red or white, certified vegan wine');

-- ---------------------------------------------------------------------
-- CARATTERISTICHE DEI PRODOTTI (icone e filtri nel menù)
-- ---------------------------------------------------------------------
-- Senza glutine: insalata, patatine e quasi tutte le bevande (non la birra)
UPDATE products SET gluten_free = 1 WHERE id IN (15, 16, 21, 22, 24, 25, 26, 27, 28);
-- Piccanti: diavola vegetale, patatine alla paprika
UPDATE products SET spicy = 1 WHERE id IN (5, 16);

-- Allergeni (Reg. UE 1169/2011; essendo tutto vegano non ci sono latte, uova, pesce, crostacei, molluschi)
UPDATE products SET allergens = 'glutine'                      WHERE id IN (1, 3, 4, 7, 8, 23);
UPDATE products SET allergens = 'glutine,frutta_guscio'        WHERE id IN (2, 17);
UPDATE products SET allergens = 'glutine,soia'                 WHERE id IN (5, 12);
UPDATE products SET allergens = 'glutine,soia,frutta_guscio'   WHERE id = 6;
UPDATE products SET allergens = 'glutine,sesamo'               WHERE id = 11;
UPDATE products SET allergens = 'glutine,soia,sedano'          WHERE id = 13;
UPDATE products SET allergens = 'glutine,senape,sesamo'        WHERE id = 14;
UPDATE products SET allergens = 'sesamo'                       WHERE id = 15;
UPDATE products SET allergens = 'solfiti'                      WHERE id IN (27, 28);
