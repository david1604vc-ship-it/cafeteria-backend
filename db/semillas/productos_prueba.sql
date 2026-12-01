-- ============================================================================
--  Productos de PRUEBA — catálogo simulado de la cafetería (39 productos)
-- ----------------------------------------------------------------------------
--  Sirve para empezar a probar con un menú realista. Después puedes editar,
--  ocultar o agregar productos desde el panel: Administrador → Productos.
--
--  - Si un producto con el mismo NOMBRE ya existe, NO se duplica: solo se le
--    asigna su subcategoría (sirve para los filtros del menú).
--  - Las categorías (Comida, Bebidas, Postres, Otros) deben existir: vienen
--    en db/dump.sql.
--  - Ejecutar después de migraciones/002_roles_cocina_cajero.sql
--
--  phpMyAdmin → selecciona la base → pestaña SQL → pega → Continuar.
-- ============================================================================

SET NAMES utf8mb4;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Club Sándwich', 'Triple con jamón, pollo, queso, lechuga, tomate y papas.', 80.00, '1 plato', 'sandwich', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Club Sándwich') LIMIT 1;
UPDATE productos SET subcategoria = 'sandwich' WHERE nombre = 'Club Sándwich' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Sándwich Caprese', 'Mozzarella, jitomate y albahaca fresca.', 65.00, '1 pieza', 'sandwich', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Sándwich Caprese') LIMIT 1;
UPDATE productos SET subcategoria = 'sandwich' WHERE nombre = 'Sándwich Caprese' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Sándwich de Pollo', 'Pechuga a la plancha, lechuga, jitomate y aderezo.', 70.00, '1 pieza', 'sandwich', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Sándwich de Pollo') LIMIT 1;
UPDATE productos SET subcategoria = 'sandwich' WHERE nombre = 'Sándwich de Pollo' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Torta de Milanesa', 'Milanesa de res, frijoles, aguacate, jitomate y chipotle.', 75.00, '1 pieza', 'torta', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Torta de Milanesa') LIMIT 1;
UPDATE productos SET subcategoria = 'torta' WHERE nombre = 'Torta de Milanesa' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Torta Cubana', 'Jamón, milanesa, salchicha, queso oaxaca y aguacate.', 85.00, '1 pieza', 'torta', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Torta Cubana') LIMIT 1;
UPDATE productos SET subcategoria = 'torta' WHERE nombre = 'Torta Cubana' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Tacos al Pastor', 'Con piña, cebolla y cilantro.', 60.00, '3 piezas', 'tacos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Tacos al Pastor') LIMIT 1;
UPDATE productos SET subcategoria = 'tacos' WHERE nombre = 'Tacos al Pastor' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Tacos de Barbacoa', 'Barbacoa de res con consomé.', 65.00, '3 piezas', 'tacos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Tacos de Barbacoa') LIMIT 1;
UPDATE productos SET subcategoria = 'tacos' WHERE nombre = 'Tacos de Barbacoa' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Quesadillas', 'De queso oaxaca en tortilla de maíz.', 55.00, '2 piezas', 'antojitos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Quesadillas') LIMIT 1;
UPDATE productos SET subcategoria = 'antojitos' WHERE nombre = 'Quesadillas' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Enchiladas Verdes', 'Rellenas de pollo, con crema y queso.', 75.00, '4 piezas', 'antojitos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Enchiladas Verdes') LIMIT 1;
UPDATE productos SET subcategoria = 'antojitos' WHERE nombre = 'Enchiladas Verdes' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Morisqueta', 'Arroz blanco con frijoles y carne en salsa.', 85.00, '1 plato', 'platillos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Morisqueta') LIMIT 1;
UPDATE productos SET subcategoria = 'platillos' WHERE nombre = 'Morisqueta' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Ensalada César', 'Lechuga, pollo, crutones y aderezo césar.', 70.00, '1 plato', 'ensaladas', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Ensalada César') LIMIT 1;
UPDATE productos SET subcategoria = 'ensaladas' WHERE nombre = 'Ensalada César' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Chilaquiles Rojos', 'Con pollo, crema, queso y cebolla.', 70.00, '1 plato', 'platillos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Chilaquiles Rojos') LIMIT 1;
UPDATE productos SET subcategoria = 'platillos' WHERE nombre = 'Chilaquiles Rojos' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Hot Dog', 'Salchicha de pavo con jitomate, cebolla y mostaza.', 35.00, '1 pieza', 'antojitos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Hot Dog') LIMIT 1;
UPDATE productos SET subcategoria = 'antojitos' WHERE nombre = 'Hot Dog' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Combo Sándwich+Agua', 'Sándwich de jamón y agua fresca.', 85.00, '1 combo', 'combos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Combo Sándwich+Agua') LIMIT 1;
UPDATE productos SET subcategoria = 'combos' WHERE nombre = 'Combo Sándwich+Agua' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Combo Tacos+Refresco', '3 tacos al pastor y refresco de 600 ml.', 80.00, '1 combo', 'combos', 1 FROM categorias c
  WHERE c.nombre = 'Comida' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Combo Tacos+Refresco') LIMIT 1;
UPDATE productos SET subcategoria = 'combos' WHERE nombre = 'Combo Tacos+Refresco' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Americano', 'Café americano recién hecho.', 28.00, '1 vaso', 'cafe', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Americano') LIMIT 1;
UPDATE productos SET subcategoria = 'cafe' WHERE nombre = 'Americano' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Cappuccino', 'Espresso con leche espumada.', 35.00, '1 vaso', 'cafe', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Cappuccino') LIMIT 1;
UPDATE productos SET subcategoria = 'cafe' WHERE nombre = 'Cappuccino' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Latte', 'Espresso con leche vaporizada, caliente o helado.', 38.00, '1 vaso', 'cafe', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Latte') LIMIT 1;
UPDATE productos SET subcategoria = 'cafe' WHERE nombre = 'Latte' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Frappe Caramelo', 'Café frappé con caramelo y crema batida.', 42.00, '1 vaso', 'frappe', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Frappe Caramelo') LIMIT 1;
UPDATE productos SET subcategoria = 'frappe' WHERE nombre = 'Frappe Caramelo' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Frappe Mocha', 'Café frappé con chocolate y crema batida.', 42.00, '1 vaso', 'frappe', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Frappe Mocha') LIMIT 1;
UPDATE productos SET subcategoria = 'frappe' WHERE nombre = 'Frappe Mocha' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Jugo de Naranja', 'Naranja exprimida al momento.', 28.00, '1 vaso', 'jugos', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Jugo de Naranja') LIMIT 1;
UPDATE productos SET subcategoria = 'jugos' WHERE nombre = 'Jugo de Naranja' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Jugo Verde', 'Nopal, piña, apio y naranja.', 30.00, '1 vaso', 'jugos', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Jugo Verde') LIMIT 1;
UPDATE productos SET subcategoria = 'jugos' WHERE nombre = 'Jugo Verde' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Licuado de Fresa', 'Fresa natural con leche.', 35.00, '1 vaso', 'licuados', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Licuado de Fresa') LIMIT 1;
UPDATE productos SET subcategoria = 'licuados' WHERE nombre = 'Licuado de Fresa' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Licuado de Plátano', 'Plátano con leche y canela.', 32.00, '1 vaso', 'licuados', 1 FROM categorias c
  WHERE c.nombre = 'Bebidas' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Licuado de Plátano') LIMIT 1;
UPDATE productos SET subcategoria = 'licuados' WHERE nombre = 'Licuado de Plátano' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Cheesecake de Fresa', 'Rebanada con mermelada de fresa.', 50.00, '1 pieza', 'pasteles', 1 FROM categorias c
  WHERE c.nombre = 'Postres' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Cheesecake de Fresa') LIMIT 1;
UPDATE productos SET subcategoria = 'pasteles' WHERE nombre = 'Cheesecake de Fresa' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Pastel de Chocolate', 'Rebanada de pastel de chocolate.', 42.00, '1 rebanada', 'pasteles', 1 FROM categorias c
  WHERE c.nombre = 'Postres' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Pastel de Chocolate') LIMIT 1;
UPDATE productos SET subcategoria = 'pasteles' WHERE nombre = 'Pastel de Chocolate' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Pastel de Zanahoria', 'Con betún de queso crema.', 40.00, '1 rebanada', 'pasteles', 1 FROM categorias c
  WHERE c.nombre = 'Postres' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Pastel de Zanahoria') LIMIT 1;
UPDATE productos SET subcategoria = 'pasteles' WHERE nombre = 'Pastel de Zanahoria' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Muffin de Chocolate', 'Con chispas de chocolate.', 25.00, '1 pieza', 'panes', 1 FROM categorias c
  WHERE c.nombre = 'Postres' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Muffin de Chocolate') LIMIT 1;
UPDATE productos SET subcategoria = 'panes' WHERE nombre = 'Muffin de Chocolate' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Muffin de Vainilla', 'Esponjoso, sabor vainilla.', 22.00, '1 pieza', 'panes', 1 FROM categorias c
  WHERE c.nombre = 'Postres' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Muffin de Vainilla') LIMIT 1;
UPDATE productos SET subcategoria = 'panes' WHERE nombre = 'Muffin de Vainilla' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Muffin de Arándanos', 'Con arándanos naturales.', 25.00, '1 pieza', 'panes', 1 FROM categorias c
  WHERE c.nombre = 'Postres' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Muffin de Arándanos') LIMIT 1;
UPDATE productos SET subcategoria = 'panes' WHERE nombre = 'Muffin de Arándanos' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Gelatina', 'De mosaico o de leche.', 18.00, '1 vaso', 'postres', 1 FROM categorias c
  WHERE c.nombre = 'Postres' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Gelatina') LIMIT 1;
UPDATE productos SET subcategoria = 'postres' WHERE nombre = 'Gelatina' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Agua Fresca', 'Jamaica, horchata o limón (del día).', 20.00, '1 vaso', 'bebidas', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Agua Fresca') LIMIT 1;
UPDATE productos SET subcategoria = 'bebidas' WHERE nombre = 'Agua Fresca' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Agua Mineral', 'Agua mineral.', 18.00, '600ml', 'bebidas', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Agua Mineral') LIMIT 1;
UPDATE productos SET subcategoria = 'bebidas' WHERE nombre = 'Agua Mineral' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Refresco', 'Refresco de cola u otros sabores.', 22.00, '600ml', 'bebidas', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Refresco') LIMIT 1;
UPDATE productos SET subcategoria = 'bebidas' WHERE nombre = 'Refresco' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Papas Sabritas', 'Bolsa de papas.', 25.00, '1 bolsa', 'botanas', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Papas Sabritas') LIMIT 1;
UPDATE productos SET subcategoria = 'botanas' WHERE nombre = 'Papas Sabritas' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Chetos', 'Bolsa de botana.', 20.00, '1 bolsa', 'botanas', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Chetos') LIMIT 1;
UPDATE productos SET subcategoria = 'botanas' WHERE nombre = 'Chetos' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Galletas Oreo', 'Paquete de galletas.', 20.00, '1 paquete', 'dulces', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Galletas Oreo') LIMIT 1;
UPDATE productos SET subcategoria = 'dulces' WHERE nombre = 'Galletas Oreo' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Chocolates', 'Chocolate surtido.', 20.00, '1 pieza', 'dulces', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Chocolates') LIMIT 1;
UPDATE productos SET subcategoria = 'dulces' WHERE nombre = 'Chocolates' AND subcategoria IS NULL;

INSERT INTO productos (id_categoria, nombre, descripcion, precio, unidad, subcategoria, disponible)
  SELECT c.id_categoria, 'Dulces', 'Dulce surtido.', 10.00, '1 pieza', 'dulces', 1 FROM categorias c
  WHERE c.nombre = 'Otros' AND NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Dulces') LIMIT 1;
UPDATE productos SET subcategoria = 'dulces' WHERE nombre = 'Dulces' AND subcategoria IS NULL;
