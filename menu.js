/* Página del menú: filtros, buscador, ficha, comparador, favoritos, «No sé qué pedir» y barista. */
(function iniciarMenu() {
  // ===== Elementos principales y estado =====
  const rejilla = $("#grid");
  const velo = $("#velo");
  const ventana = $("#modal");
  const bandeja = $("#bandeja");

  const CATEGORIAS = { todas: "Todo", C: "Caliente", F: "Frío", P: "Panadería y cocina" };
  const PERFILES = { d: "Dulce", i: "Intenso", s: "Sin café", t: "Temporada" };
  const DURACION_AZAR_MS = 500;

  const filtros = { categoria: "todas", perfiles: new Set(), texto: "" };
  let slugsAComparar = [];
  let elementoQueAbrioLaVentana = null;
  let ultimoProductoAlAzar = "";
  let eligiendoAlAzar = false;

  // ===== Filtros y lista de productos =====
  function crearBotonesDeFiltro() {
    $("#fcat").innerHTML = Object.entries(CATEGORIAS)
      .map(([clave, nombre]) => {
        return `<button type="button" data-cat="${clave}" aria-pressed="${clave === "todas"}">${nombre}</button>`;
      })
      .join("");

    $("#fper").innerHTML = Object.entries(PERFILES)
      .map(([clave, nombre]) => {
        return `<button type="button" data-per="${clave}" aria-pressed="false">${nombre}</button>`;
      })
      .join("");
  }

  function productosFiltrados() {
    const palabras = normalizarTexto(filtros.texto).split(/\s+/).filter(Boolean);

    return PRODUCTOS.filter((producto) => {
      const coincideCategoria = filtros.categoria === "todas" || producto.cat === filtros.categoria;
      const coincidePerfiles = [...filtros.perfiles].every((perfil) =>
        producto.perfil.includes(perfil),
      );
      const textoDelProducto = normalizarTexto(
        producto.nombre + " " + producto.notas + " " + producto.desc,
      );
      const coincideTexto = palabras.every((palabra) => textoDelProducto.includes(palabra));
      return coincideCategoria && coincidePerfiles && coincideTexto;
    });
  }

  function cambiarFondoDeCategoria() {
    $$(".capa").forEach((capa) => {
      capa.classList.toggle("on", capa.dataset.f === filtros.categoria);
    });
  }

  function marcarCasillasDeComparacion() {
    $$("[data-cmp]", rejilla).forEach((casilla) => {
      casilla.checked = slugsAComparar.includes(casilla.dataset.cmp);
    });
  }

  function actualizarBotonesDeFiltro() {
    $$("#fcat button").forEach((boton) => {
      boton.setAttribute("aria-pressed", boton.dataset.cat === filtros.categoria);
    });
    $$("#fper button").forEach((boton) => {
      boton.setAttribute("aria-pressed", filtros.perfiles.has(boton.dataset.per));
    });
  }

  function mostrarProductos() {
    const lista = productosFiltrados();

    if (lista.length > 0) {
      rejilla.innerHTML = lista.map((producto) => tarjetaDeProducto(producto)).join("");
    } else {
      rejilla.innerHTML =
        '<p class="sin-res">Nada coincide con esa búsqueda. Prueba con otra palabra o quita un filtro.</p>';
    }

    $("#cuenta").textContent = lista.length + (lista.length === 1 ? " producto" : " productos");
    cambiarFondoDeCategoria();
    marcarCasillasDeComparacion();
    actualizarBotonesDeFiltro();
  }

  // ===== Ventana de ficha y comparación =====
  function mostrarVentana() {
    velo.hidden = false;
    $("[data-cerrar]", ventana).focus();
  }

  function cerrarVentana() {
    velo.hidden = true;
    if (elementoQueAbrioLaVentana && elementoQueAbrioLaVentana.focus)
      elementoQueAbrioLaVentana.focus();
    if (location.hash) history.replaceState(null, "", location.pathname);
  }

  function barraDeMedida(titulo, valor) {
    return `<div class="medida"><span>${titulo}</span>
      <i style="--v: ${valor * 20}%" role="img" aria-label="${titulo} ${valor} de 5"></i></div>`;
  }

  function panParaMaridar(producto) {
    if (!producto.maridaje) return null;
    return PRODUCTOS.find((otro) => otro.cat === "P" && otro.nombre.startsWith(producto.maridaje));
  }

  function abrirFicha(slug) {
    const producto = buscarProducto(slug);
    if (!producto) return;
    elementoQueAbrioLaVentana = document.activeElement;

    const pan = panParaMaridar(producto);
    const tueste = producto.tueste ? ". Tueste " + producto.tueste.toLowerCase() : "";
    const barras = producto.cuerpo
      ? barraDeMedida("Cuerpo", producto.cuerpo) +
        barraDeMedida("Acidez", producto.acidez) +
        barraDeMedida("Dulzor", producto.dulzor)
      : "";
    const maridaje = pan
      ? `<p>Maridaje: <button type="button" class="btn mini suave" data-ver="${pan.slug}">
          ${escapar(pan.nombre)}</button></p>`
      : "";
    const agotado = producto.disp ? "" : " (agotado por ahora)";
    const bloqueado = producto.disp ? "" : " disabled";

    ventana.innerHTML = `
      <button type="button" class="cerrar" data-cerrar aria-label="Cerrar ficha">×</button>
      <div>${fotoDeProducto(producto)}</div>
      <div>
        <h2 id="mt">${escapar(producto.nombre)}</h2>
        <p>${escapar(producto.desc)}</p>
        <p class="momento">${momentoDelProducto(producto)}</p>
        <p class="notas">Notas: ${escapar(producto.notas)}${tueste}. ${producto.temp}.</p>
        ${barras}
        ${maridaje}
        <p><b>${formatearPrecio(producto.precio)}</b>${agotado}</p>
        <button type="button" class="btn" data-add="${producto.slug}"${bloqueado}>Agregar al pedido</button>
        ${botonAntojo(producto)}
      </div>`;
    mostrarVentana();
  }

  const FILAS_DE_COMPARACION = [
    { etiqueta: "Temperatura", valor: (p) => p.temp },
    { etiqueta: "Precio", valor: (p) => formatearPrecio(p.precio) },
    { etiqueta: "Tueste", valor: (p) => p.tueste || "No aplica" },
    { etiqueta: "Notas", valor: (p) => p.notas },
    { etiqueta: "Cuerpo", valor: (p) => p.cuerpo + " de 5" },
    { etiqueta: "Acidez", valor: (p) => p.acidez + " de 5" },
    { etiqueta: "Dulzor", valor: (p) => p.dulzor + " de 5" },
  ];

  function abrirComparacion() {
    const [primero, segundo] = slugsAComparar.map((slug) => buscarProducto(slug));
    elementoQueAbrioLaVentana = document.activeElement;

    const filas = FILAS_DE_COMPARACION.map((fila) => {
      return `<tr><th>${fila.etiqueta}</th>
        <td>${escapar(fila.valor(primero))}</td><td>${escapar(fila.valor(segundo))}</td></tr>`;
    }).join("");

    ventana.innerHTML = `
      <button type="button" class="cerrar" data-cerrar aria-label="Cerrar comparación">×</button>
      <h2 id="mt" style="grid-column: 1 / -1">Comparar bebidas</h2>
      <table class="comp">
        <thead><tr><th></th><th>${escapar(primero.nombre)}</th><th>${escapar(segundo.nombre)}</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>`;
    mostrarVentana();
  }

  function actualizarBandeja() {
    const nombres = slugsAComparar.map((slug) => buscarProducto(slug).nombre);
    bandeja.hidden = slugsAComparar.length === 0;
    $("#bt").textContent = nombres.join(" y ");
    $("#bc").disabled = slugsAComparar.length < 2;
  }

  // ===== Favoritos: lista «Mis antojos» =====
  function mostrarListaDeAntojos() {
    const productos = obtenerAntojos()
      .map((slug) => buscarProducto(slug))
      .filter(Boolean);

    $("#antojos").hidden = productos.length === 0;
    $("#alista").innerHTML = productos
      .map((producto) => {
        const bloqueado = producto.disp ? "" : " disabled";
        return `<div class="linea">
          <span>${escapar(producto.nombre)}</span>
          <span class="q">${formatearPrecio(producto.precio)}
            <button type="button" class="btn mini" data-add="${producto.slug}"${bloqueado}>Agregar</button>
            ${botonAntojo(producto)}
          </span>
        </div>`;
      })
      .join("");
  }

  // ===== «No sé qué pedir» =====
  function mostrarResultadoAlAzar(producto) {
    const resultado = $("#azr");
    resultado.removeAttribute("aria-busy");
    resultado.innerHTML = `<div class="resultado">
      <h3>${escapar(producto.nombre)}</h3>
      <p>${escapar(producto.desc)}</p>
      <p><b>${formatearPrecio(producto.precio)}</b></p>
      <button type="button" class="btn" data-add="${producto.slug}">Sí, lo pido</button>
      <button type="button" class="btn suave" id="otro">Pedir otro</button>
    </div>`;
  }

  function elegirProductoAlAzar() {
    if (eligiendoAlAzar) return;
    eligiendoAlAzar = true;

    const opciones = PRODUCTOS.filter((p) => p.disp && p.slug !== ultimoProductoAlAzar);
    const producto = opciones[Math.floor(Math.random() * opciones.length)];
    ultimoProductoAlAzar = producto.slug;

    const resultado = $("#azr");
    resultado.setAttribute("aria-busy", "true");
    resultado.innerHTML = '<p class="gira">Eligiendo algo para ti…</p>';

    setTimeout(() => {
      eligiendoAlAzar = false;
      mostrarResultadoAlAzar(producto);
    }, DURACION_AZAR_MS);
  }

  // ===== Recomendación del barista (3 pasos) =====
  const PREGUNTAS_BARISTA = [
    { titulo: "Temperatura", clave: "temperatura", opciones: ["Caliente", "Frío"] },
    { titulo: "Intensidad", clave: "intensidad", opciones: ["Suave", "Intensa"] },
    {
      titulo: "Nota favorita",
      clave: "nota",
      opciones: ["dulce", "chocolate", "frutal", "especiada"],
    },
  ];

  const PALABRAS_POR_NOTA = {
    dulce: ["caramelo", "vainilla", "dulce"],
    chocolate: ["cacao", "chocolate"],
    frutal: ["limón", "fresa", "menta", "fruta"],
    especiada: ["canela", "cardamomo", "avellana"],
  };

  const respuestasDelBarista = {};
  let pasoDelBarista = 0;

  // Menos puntos significa que la bebida se parece más a lo que la persona pidió.
  function puntosDeBebida(producto, respuestas) {
    let puntos = 0;

    if (producto.temp !== respuestas.temperatura) puntos += 100;

    const cuerpoBuscado = respuestas.intensidad === "Intensa" ? 4 : 2;
    puntos += Math.abs(producto.cuerpo - cuerpoBuscado) * 10;

    const palabras = PALABRAS_POR_NOTA[respuestas.nota];
    const notasDelProducto = normalizarTexto(producto.notas);
    const coincideLaNota = palabras.some((palabra) =>
      notasDelProducto.includes(normalizarTexto(palabra)),
    );
    if (coincideLaNota) puntos -= 15;

    return puntos;
  }

  function bebidaRecomendada() {
    const bebidas = PRODUCTOS.filter((producto) => producto.cat !== "P" && producto.disp);
    bebidas.sort(
      (a, b) => puntosDeBebida(a, respuestasDelBarista) - puntosDeBebida(b, respuestasDelBarista),
    );
    return bebidas[0];
  }

  function mostrarPasoDelBarista() {
    const contenedor = $("#bar");

    if (pasoDelBarista < PREGUNTAS_BARISTA.length) {
      const pregunta = PREGUNTAS_BARISTA[pasoDelBarista];
      const botones = pregunta.opciones
        .map((opcion) => {
          const texto = opcion.charAt(0).toUpperCase() + opcion.slice(1);
          return `<button type="button" class="btn suave"
            data-op="${pregunta.clave}" data-v="${opcion}">${texto}</button>`;
        })
        .join("");
      contenedor.innerHTML = `<p>Paso ${pasoDelBarista + 1} de 3: ${pregunta.titulo}</p>
        <div class="opciones">${botones}</div>`;
      return;
    }

    const bebida = bebidaRecomendada();
    contenedor.innerHTML = `<div class="resultado">
      <h3>${escapar(bebida.nombre)}</h3>
      <p>${escapar(bebida.desc)} Notas: ${escapar(bebida.notas)}.</p>
      <p><b>${formatearPrecio(bebida.precio)}</b></p>
      <button type="button" class="btn" data-ver="${bebida.slug}">Ver ficha</button>
      <button type="button" class="btn suave" id="rep">Repetir</button>
    </div>`;
  }

  // ===== Eventos de interacción =====
  $("#q").addEventListener("input", (evento) => {
    filtros.texto = evento.target.value;
    mostrarProductos();
  });

  $("#fcat").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-cat]");
    if (!boton) return;
    filtros.categoria = boton.dataset.cat;
    mostrarProductos();
  });

  $("#fper").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-per]");
    if (!boton) return;

    const perfil = boton.dataset.per;
    if (filtros.perfiles.has(perfil)) filtros.perfiles.delete(perfil);
    else filtros.perfiles.add(perfil);
    mostrarProductos();
  });

  rejilla.addEventListener("change", (evento) => {
    const casilla = evento.target.closest("[data-cmp]");
    if (!casilla) return;

    const slug = casilla.dataset.cmp;
    slugsAComparar = slugsAComparar.filter((guardado) => guardado !== slug);
    if (casilla.checked) slugsAComparar.push(slug);
    if (slugsAComparar.length > 2) slugsAComparar.shift();

    marcarCasillasDeComparacion();
    actualizarBandeja();
  });

  $("#bc").addEventListener("click", abrirComparacion);

  $("#bl").addEventListener("click", () => {
    slugsAComparar = [];
    marcarCasillasDeComparacion();
    actualizarBandeja();
  });

  document.addEventListener("click", (evento) => {
    const botonVer = evento.target.closest("[data-ver]");
    if (botonVer) abrirFicha(botonVer.dataset.ver);
  });

  velo.addEventListener("click", (evento) => {
    if (evento.target === velo || evento.target.closest("[data-cerrar]")) cerrarVentana();
  });

  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && !velo.hidden) cerrarVentana();
  });

  document.addEventListener("antojos", mostrarListaDeAntojos);

  $("#descubre").addEventListener("click", (evento) => {
    if (evento.target.closest("[data-azar]") || evento.target.id === "otro") elegirProductoAlAzar();
  });

  $("#bar").addEventListener("click", (evento) => {
    const opcion = evento.target.closest("[data-op]");
    if (opcion) {
      respuestasDelBarista[opcion.dataset.op] = opcion.dataset.v;
      pasoDelBarista++;
      mostrarPasoDelBarista();
    }

    if (evento.target.id === "rep") {
      pasoDelBarista = 0;
      mostrarPasoDelBarista();
    }
  });

  // ===== Arranque =====
  crearBotonesDeFiltro();
  mostrarListaDeAntojos();
  mostrarProductos();
  mostrarPasoDelBarista();

  const slugEnLaUrl = location.hash.slice(1);
  if (slugEnLaUrl && buscarProducto(slugEnLaUrl)) abrirFicha(slugEnLaUrl);
})();
