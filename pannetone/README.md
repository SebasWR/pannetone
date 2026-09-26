# Stock Panetone

Aplicación web para administrar el inventario de productos de la panadería.

## Estructura

```text
pannetone/
├── frontend/
│   ├── stock_panetone.html
│   ├── app.js
│   ├── styles.css
│   ├── tailwind-config.js
│   └── 474463016_1106437627846496_8776457947302711695_n.jpg
├── backend/
│   └── server.js
├── data/
│   └── products.json
└── README.md
```

## Requisitos

- Node.js LTS instalado.
- Windows, macOS o Linux.
- Navegador web actualizado.

No hace falta instalar paquetes adicionales: el servidor usa módulos nativos de Node.js.

## Iniciar la aplicación

Desde la carpeta raíz del proyecto ejecutá:

```powershell
cd "C:\Users\sebar\Desktop\Pibes\pannetone"
& "C:\Program Files\nodejs\node.exe" backend\server.js
```

También podés usar `node backend/server.js` si Node.js está agregado al `PATH`.

## Abrir la página

En la computadora del servidor:

```text
http://localhost:8000/stock_panetone.html
```

Desde otro dispositivo conectado a la misma red:

```text
http://192.168.1.5:8000/stock_panetone.html
```

La IP puede cambiar según la red. Consultala con `ipconfig`.

## Funcionalidades

- Alta, edición y eliminación de productos.
- Categorías y filtros.
- Control de stock con botones `+` y `-`.
- Imágenes de productos.
- Validación de cantidades y fechas.
- Inventario compartido en `data/products.json`.
- Actualización en tiempo real entre navegadores conectados.

## Red y firewall

Para permitir conexiones desde otros dispositivos, el puerto `8000` debe estar permitido en el Firewall de Windows. La computadora y el celular deben estar en la misma red, salvo que se configure un acceso externo mediante el router.

## Datos

El inventario se guarda en `data/products.json`. No borres ese archivo si querés conservar los productos.

El servidor debe permanecer ejecutándose en una terminal para que la página esté disponible.
