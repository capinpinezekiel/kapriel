-- Kapriel seed data (matches original KaprielSystem constructor)
USE kapriel;

-- Staff
INSERT INTO staff (id, name, contact, role) VALUES
  ('S-01', 'Maria Santos', '', 'Cashier'),
  ('S-02', 'Jun Reyes', '', 'Manager');

-- Default walk-in customer
INSERT INTO customers (id, name, contact) VALUES
  ('C-001', 'Walk-in guest', '');

-- Menu (same dishes as original JS)
INSERT INTO menu_items (id, name, price, description, category, available) VALUES
  ('M01', 'Lumpiang Shanghai', 160.00, 'Crispy pork spring rolls with sweet chili dip', 'Pampagana', 1),
  ('M02', 'Tokwa’t Baboy', 180.00, 'Fried tofu and pork in soy-vinegar with onions', 'Pampagana', 1),
  ('M03', 'Kinilaw na Tanigue', 280.00, 'Fresh mackerel cured in vinegar, ginger and calamansi', 'Pampagana', 1),
  ('M04', 'Chicken Adobo', 280.00, 'Chicken braised in soy sauce, vinegar and garlic', 'Ulam', 1),
  ('M05', 'Kare-Kare', 420.00, 'Oxtail and vegetables in peanut sauce with bagoong', 'Ulam', 1),
  ('M06', 'Sinigang na Baboy', 350.00, 'Pork in tamarind broth with kangkong and radish', 'Ulam', 1),
  ('M07', 'Lechon Kawali', 340.00, 'Deep-fried crispy pork belly with liver sauce', 'Ulam', 1),
  ('M08', 'Bicol Express', 300.00, 'Pork simmered in coconut milk with siling labuyo', 'Ulam', 1),
  ('M09', 'Sizzling Sisig', 320.00, 'Chopped pork on a hot plate with egg and calamansi', 'Ulam', 1),
  ('M10', 'Plain rice', 40.00, 'Steamed white rice', 'Kanin', 1),
  ('M11', 'Sinangag', 60.00, 'Garlic fried rice', 'Kanin', 1),
  ('M12', 'Halo-halo', 150.00, 'Shaved ice, sweet beans, leche flan, ube and ice cream', 'Panghimagas', 1),
  ('M13', 'Leche flan', 120.00, 'Silky caramel custard', 'Panghimagas', 1),
  ('M14', 'Turon with langka', 90.00, 'Banana and jackfruit in crisp wrapper, caramelized', 'Panghimagas', 1),
  ('M15', 'Bibingka', 130.00, 'Rice cake baked in banana leaf, salted egg and cheese', 'Panghimagas', 1),
  ('M16', 'Sago’t Gulaman', 70.00, 'Brown sugar syrup, tapioca pearls and jelly', 'Inumin', 1),
  ('M17', 'Calamansi juice', 80.00, 'Fresh calamansi, served cold', 'Inumin', 1),
  ('M18', 'Buko juice', 90.00, 'Young coconut water with strips of meat', 'Inumin', 1),
  ('M19', 'Kapeng barako', 100.00, 'Strong Batangas coffee, brewed hot', 'Inumin', 1);
