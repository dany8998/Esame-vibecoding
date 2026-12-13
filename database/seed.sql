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
-- MENÙ UFFICIALE (dal PDF "Menù LINFA Ristorante Pizzeria Vegano")
-- 10 prodotti per reparto (il massimo consentito), prezzi e allergeni del PDF.
-- Legenda PDF: GLU=glutine, FRU=frutta a guscio, SOY=soia, SED=sedano, SOL=solfiti.
-- "Senza glutine" = prodotti senza GLU; "piccante" = Diavola Mediterranea.
-- ---------------------------------------------------------------------

-- PIZZERIA (reparto 1)
INSERT INTO products (id, department_id, price, sort_order, gluten_free, spicy, allergens) VALUES
(1, 1, 7.50, 1, 0, 0, 'glutine'),
(2, 1, 9.50, 2, 0, 0, 'glutine,frutta_guscio'),
(3, 1, 11.00, 3, 0, 0, 'glutine,frutta_guscio'),
(4, 1, 12.00, 4, 0, 0, 'glutine,soia'),
(5, 1, 13.00, 5, 0, 0, 'glutine,frutta_guscio'),
(6, 1, 11.50, 6, 0, 0, 'glutine,frutta_guscio'),
(7, 1, 11.50, 7, 0, 1, 'glutine'),
(8, 1, 11.00, 8, 0, 0, 'glutine,frutta_guscio,solfiti'),
(9, 1, 12.50, 9, 0, 0, 'glutine,soia'),
(10, 1, 5.00, 10, 0, 0, 'glutine');

INSERT INTO product_translations (product_id, lang, name, description) VALUES
(1, 'it', 'Marinara Antica', 'Pomodoro San Marzano DOP, aglio rosso di Nubia, origano di montagna, olio EVO a crudo.'),
(1, 'en', 'Ancient Marinara', 'San Marzano PDO tomato, Nubia red garlic, mountain oregano, raw extra virgin olive oil.'),
(2, 'it', 'Margherita Linfa', 'Pomodoro San Marzano, stracciatella vegetale artigianale di anacardi, basilico fresco, olio EVO.'),
(2, 'en', 'Linfa Margherita', 'San Marzano tomato, artisanal cashew plant-based stracciatella, fresh basil, EVOO.'),
(3, 'it', 'Orto di Stagione', 'Crema di zucchine, fiori di zucca, pomodorini confit, olive taggiasche, fonduta leggera di mandorle.'),
(3, 'en', 'Seasonal Garden', 'Zucchini cream, zucchini blossoms, confit cherry tomatoes, Taggiasca olives, light almond fondue.'),
(4, 'it', 'Carbonara al Forno', 'Base bianca, crema di ceci e curcuma, "guanciale" croccante di seitan affumicato, pepe nero, lievito alimentare.'),
(4, 'en', 'Baked Vegan Carbonara', 'White base, chickpea and turmeric cream, crispy smoked seitan "guanciale", black pepper, nutritional yeast.'),
(5, 'it', 'Bosco e Tartufo', 'Funghi cardoncelli arrosto, crema di porcini, scaglie di stagionato vegetale, prezzemolo, olio al tartufo nero.'),
(5, 'en', 'Woods & Truffle', 'Roasted king oyster mushrooms, porcini cream, aged plant-based cheese shavings, parsley, black truffle oil.'),
(6, 'it', 'Parmigiana Verace', 'Pomodoro, melanzane al forno, mozzarella vegetale fondente, basilico, granella di anacardi tostati.'),
(6, 'en', 'Authentic Eggplant Parmigiana', 'Tomato sauce, baked eggplant, melting plant-based mozzarella, basil, toasted cashew crumble.'),
(7, 'it', 'Diavola Mediterranea', 'Pomodoro San Marzano, ragù piccante di lenticchie e peperoncino calabrese, cipolla rossa caramellata, olive nere.'),
(7, 'en', 'Mediterranean Spicy', 'San Marzano tomato, spicy lentil and Calabrian chili ragù, caramelized red onion, black olives.'),
(8, 'it', 'Zucca e Rosmarino', 'Vellutata di zucca violina, patate al rosmarino, noci pecan tostate, riduzione di aceto balsamico.'),
(8, 'en', 'Pumpkin & Rosemary', 'Butternut squash velouté, rosemary potatoes, toasted pecan nuts, balsamic vinegar reduction.'),
(9, 'it', 'Friarielli e Salsiccia Vegetale', 'Friarielli napoletani ripassati, sbriciolata di salsiccia vegetale alle erbe, provola affumicata veg.'),
(9, 'en', 'Friarielli & Plant Sausage', 'Sautéed Neapolitan friarielli, crumbled herb plant-based sausage, smoked vegan provola.'),
(10, 'it', 'Focaccia al Rosmarino e Sale Integrale', 'Impasto ad alta idratazione a lunga lievitazione, rosmarino fresco, sale marino integrale di Cervia.'),
(10, 'en', 'Rosemary & Sea Salt Focaccia', 'High-hydration slow-risen dough, fresh rosemary, Cervia whole sea salt.');

-- RISTORANTE (reparto 2)
INSERT INTO products (id, department_id, price, sort_order, gluten_free, spicy, allergens) VALUES
(11, 2, 8.00, 1, 0, 0, 'glutine,frutta_guscio'),
(12, 2, 14.00, 2, 0, 0, 'glutine,frutta_guscio,solfiti'),
(13, 2, 13.00, 3, 0, 0, 'glutine,sedano'),
(14, 2, 12.50, 4, 0, 0, 'glutine,frutta_guscio'),
(15, 2, 14.50, 5, 1, 0, 'sedano,solfiti'),
(16, 2, 13.50, 6, 0, 0, 'glutine,sedano,soia'),
(17, 2, 13.00, 7, 1, 0, 'frutta_guscio'),
(18, 2, 12.50, 8, 0, 0, 'glutine'),
(19, 2, 7.00, 9, 0, 0, 'glutine,frutta_guscio,soia'),
(20, 2, 6.50, 10, 1, 0, 'frutta_guscio');

INSERT INTO product_translations (product_id, lang, name, description) VALUES
(11, 'it', 'Bruschetta Caprese Vegetale', 'Pane casereccio tostato, pomodori datterini marinati, ricotta montata di mandorle, pesto al basilico.'),
(11, 'en', 'Plant-Based Caprese Bruschetta', 'Toasted rustic bread, marinated datterini tomatoes, whipped almond ricotta, basil pesto.'),
(12, 'it', 'Tagliere dell''Orto e del Bosco', 'Selezione di formaggi vegetali fermentati, giardiniera fatta in casa, confettura di fichi e crostini caldi.'),
(12, 'en', 'Garden & Woods Tasting Board', 'Selection of fermented plant-based cheeses, homemade pickled vegetables, fig jam, warm crostini.'),
(13, 'it', 'Tagliatelle al Ragù della Tradizione', 'Pasta fresca trafilata al bronzo con ragù lento di lenticchie nere, funghi shiitake e soffritto aromatico.'),
(13, 'en', 'Traditional Plant-Based Ragù Tagliatelle', 'Bronze-die fresh pasta with slow-cooked black lentil and shiitake mushroom ragù.'),
(14, 'it', 'Spaghettoni Cacio, Pepe e Lime', 'Crema vellutata di anacardi fermentati, pepe nero Tellicherry tostato, scorza di lime grattugiata.'),
(14, 'en', 'Cacio, Pepe & Lime Spaghettoni', 'Velvety fermented cashew cream, toasted Tellicherry black pepper, grated lime zest.'),
(15, 'it', 'Risotto Zafferano e Funghi Arrosto', 'Riso Carnaroli mantecato allo zafferano in pistilli, funghi pioppini spadellati, olio al prezzemolo.'),
(15, 'en', 'Saffron & Roasted Mushroom Risotto', 'Carnaroli rice creamed with saffron threads, sautéed pioppini mushrooms, parsley oil.'),
(16, 'it', 'Lasagna Verde alla Bolognese Veg', 'Sfoglia agli spinaci, ragù vegetale di piselli e funghi, besciamella all''avena, crosticina dorata.'),
(16, 'en', 'Green Vegan Bolognese Lasagna', 'Spinach pasta sheets, pea and mushroom ragù, oat béchamel, golden crust.'),
(17, 'it', 'Melanzana alla Parmigiana Scomposta', 'Melanzana perlina glassata al forno, salsa di datterini arrosto, spuma di basilico e cialda croccante.'),
(17, 'en', 'Deconstructed Eggplant Parmigiana', 'Oven-glazed pearl eggplant, roasted datterini sauce, basil foam, crispy wafer.'),
(18, 'it', 'Polpette al Sugo della Domenica', 'Polpette morbide di ceci, melanzane e pane raffermo in salsa di pomodoro fresco e basilico.'),
(18, 'en', 'Sunday-Style Plant Meatballs', 'Tender chickpea, eggplant, and rustic bread balls in fresh tomato and basil sauce.'),
(19, 'it', 'Tiramisù Linfa', 'Savoiardi artigianali bagnati al caffè espresso, crema soffice al mascarpone vegetale, cacao amaro.'),
(19, 'en', 'Linfa Tiramisù', 'Artisanal ladyfingers soaked in espresso, fluffy plant-based mascarpone cream, unsweetened cocoa.'),
(20, 'it', 'Panna Cotta ai Frutti di Bosco', 'Panna cotta alla vaniglia Bourbon su base di latte di mandorla, coulis tiepido di frutti rossi.'),
(20, 'en', 'Berry Panna Cotta', 'Bourbon vanilla panna cotta made with almond milk, warm red berry coulis.');

-- BAR (reparto 3)
INSERT INTO products (id, department_id, price, sort_order, gluten_free, spicy, allergens) VALUES
(21, 3, 2.50, 1, 1, 0, ''),
(22, 3, 2.50, 2, 1, 0, ''),
(23, 3, 5.50, 3, 0, 0, 'glutine'),
(24, 3, 6.00, 4, 0, 0, 'glutine'),
(25, 3, 6.00, 5, 1, 0, 'solfiti'),
(26, 3, 6.00, 6, 1, 0, 'solfiti'),
(27, 3, 7.50, 7, 1, 0, 'solfiti'),
(28, 3, 5.50, 8, 1, 0, 'sedano'),
(29, 3, 4.50, 9, 1, 0, ''),
(30, 3, 1.50, 10, 1, 0, '');

INSERT INTO product_translations (product_id, lang, name, description) VALUES
(21, 'it', 'Acqua Naturale (75 cl)', 'Bottiglia in vetro.'),
(21, 'en', 'Still Mineral Water (75 cl)', 'Glass bottle.'),
(22, 'it', 'Acqua Frizzante (75 cl)', 'Bottiglia in vetro.'),
(22, 'en', 'Sparkling Mineral Water (75 cl)', 'Glass bottle.'),
(23, 'it', 'Birra Artigianale Chiara (33 cl)', 'Birra non filtrata ad alta fermentazione, note agrumate e floreali.'),
(23, 'en', 'Craft Blonde Ale (33 cl)', 'Unfiltered top-fermented craft beer with citrus and floral notes.'),
(24, 'it', 'Birra Artigianale Ambrata (33 cl)', 'Birra artigianale maltata con sentori di caramello e frutta secca.'),
(24, 'en', 'Craft Amber Ale (33 cl)', 'Malted craft beer with hints of caramel and dried fruit.'),
(25, 'it', 'Calice di Vino Rosso Biologico', 'Selezione del territorio, vinificazione 100% vegana senza chiarificanti animali.'),
(25, 'en', 'Glass of Organic Red Wine', 'Local selection, 100% vegan vinification without animal fining agents.'),
(26, 'it', 'Calice di Vino Bianco Biologico', 'Fresco e minerale, vinificazione 100% vegana.'),
(26, 'en', 'Glass of Organic White Wine', 'Crisp and mineral, 100% vegan vinification.'),
(27, 'it', 'Spritz Botanico Linfa', 'Bitter alle erbe mediterranee, prosecco biologico vegano, soda, rosmarino e scorza d''arancia.'),
(27, 'en', 'Linfa Botanical Spritz', 'Mediterranean herbal bitter, organic vegan prosecco, soda, rosemary, orange peel.'),
(28, 'it', 'Estratto Verde Fresco', 'Mela verde, cetriolo, sedano, zenzero fresco e limone.'),
(28, 'en', 'Fresh Green Cold-Pressed Juice', 'Green apple, cucumber, celery, fresh ginger, and lemon.'),
(29, 'it', 'Limonata Artigianale Salvia e Limone', 'Succo di limoni italiani, infuso di salvia fresca, sciroppo d''agave, acqua frizzante.'),
(29, 'en', 'Artisanal Sage & Lemon Soda', 'Italian lemon juice, fresh sage infusion, agave syrup, sparkling water.'),
(30, 'it', 'Caffè Espresso Biologico', 'Miscela 100% Arabica da agricoltura biologica.'),
(30, 'en', 'Organic Espresso Coffee', '100% Arabica organic blend.');

-- Immagini dei piatti (public/img/piatti): foto generate con IA (Google Gemini) per i 20 piatti
-- di pizzeria e ristorante, illustrazioni originali (SVG) per le bevande.
-- Si possono cambiare dalla cassa (Menù → Modifica → Immagine del piatto).
UPDATE products SET image = 'img/piatti/marinara.jpg' WHERE id = 1;
UPDATE products SET image = 'img/piatti/margherita.jpg' WHERE id = 2;
UPDATE products SET image = 'img/piatti/orto.jpg' WHERE id = 3;
UPDATE products SET image = 'img/piatti/carbonara.jpg' WHERE id = 4;
UPDATE products SET image = 'img/piatti/bosco.jpg' WHERE id = 5;
UPDATE products SET image = 'img/piatti/parmigiana.jpg' WHERE id = 6;
UPDATE products SET image = 'img/piatti/diavola.jpg' WHERE id = 7;
UPDATE products SET image = 'img/piatti/zucca.jpg' WHERE id = 8;
UPDATE products SET image = 'img/piatti/friarielli.jpg' WHERE id = 9;
UPDATE products SET image = 'img/piatti/focaccia.jpg' WHERE id = 10;
UPDATE products SET image = 'img/piatti/bruschetta.jpg' WHERE id = 11;
UPDATE products SET image = 'img/piatti/tagliere.jpg' WHERE id = 12;
UPDATE products SET image = 'img/piatti/tagliatelle.jpg' WHERE id = 13;
UPDATE products SET image = 'img/piatti/spaghettoni.jpg' WHERE id = 14;
UPDATE products SET image = 'img/piatti/risotto.jpg' WHERE id = 15;
UPDATE products SET image = 'img/piatti/lasagna.jpg' WHERE id = 16;
UPDATE products SET image = 'img/piatti/melanzana.jpg' WHERE id = 17;
UPDATE products SET image = 'img/piatti/polpette.jpg' WHERE id = 18;
UPDATE products SET image = 'img/piatti/tiramisu.jpg' WHERE id = 19;
UPDATE products SET image = 'img/piatti/pannacotta.jpg' WHERE id = 20;
UPDATE products SET image = 'img/piatti/acqua_naturale.svg' WHERE id = 21;
UPDATE products SET image = 'img/piatti/acqua_frizzante.svg' WHERE id = 22;
UPDATE products SET image = 'img/piatti/birra_chiara.svg' WHERE id = 23;
UPDATE products SET image = 'img/piatti/birra_ambrata.svg' WHERE id = 24;
UPDATE products SET image = 'img/piatti/vino_rosso.svg' WHERE id = 25;
UPDATE products SET image = 'img/piatti/vino_bianco.svg' WHERE id = 26;
UPDATE products SET image = 'img/piatti/spritz.svg' WHERE id = 27;
UPDATE products SET image = 'img/piatti/estratto.svg' WHERE id = 28;
UPDATE products SET image = 'img/piatti/limonata.svg' WHERE id = 29;
UPDATE products SET image = 'img/piatti/espresso.svg' WHERE id = 30;
