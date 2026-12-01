// =====================
// MP3H – Script escalable
// Motor genérico para múltiples páginas
// =====================

let datos = [];
//let modoVista = "cards"; // cards | table

//Control de entrada
const adminsEncoded = [
	"am9zZWphdmllcnRyb25jb3NvQGdtYWlsLmNvbQ==" //Base64
];
const admins = adminsEncoded.map(e => atob(e));
const userEmail = localStorage.getItem("email");
const esAdmin = admins.includes(userEmail);

const loginTime = parseInt(localStorage.getItem("loginTime"), 10);
const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30;

if (!userEmail || !loginTime || (Date.now() - loginTime) > THIRTY_DAYS) {
    localStorage.removeItem("email");
    localStorage.removeItem("loginTime");
    window.location.href = "login.html";
}

const btnReset = document.getElementById("btnReset");

if (btnReset) {
    if (esAdmin) {
        btnReset.style.display = "flex";   // mostrar
    } else {
        btnReset.style.display = "none";   // ocultar
    }
}

//Datos
const WORKER = "https://mp3h-backend.josejaviertroncoso.workers.dev";

const CFG = window.MP3H_CONFIG || {
    tipo: "discos",
    json: "get?dataset=mp3h",
    update: "update?dataset=mp3h",
    formulario: "form-edit.html",
    apiKey: "",
	defaultModoVista: "card",
    campos: [
        "Pos","Banda","Disco","Genero",
        "Emision Disco","Estado","Comentarios",
        "Puntuacion","Fuente Puntuacion"
    ]
};

let modoVista = CFG.defaultModoVista // cards | table

const CAMPOS_IA_FORMULARIO_LIBROS = new Set(["genero", "calificacion", "sinopsis", "resumen"]);
// =====================
// Utilidades
// =====================
function logout() {
    localStorage.removeItem("email");
    window.location.href = "login.html";
}

function normalizar(t) {
    return (t || "").toString().toLowerCase();
}

function normalizarId(campo) {
    // Caso especial: Pos mantiene mayúscula inicial
    if (campo === "Pos") return "Pos";

    // Mapa de excepciones para campos que no siguen el patrón
    const excepciones = {
        "Emision Disco": "emision",
        "Fuente Puntuacion": "fuentePuntuacion"
    };

    if (excepciones[campo]) {
        return excepciones[campo];
    }

    // Normalización general
    return campo.toLowerCase().replace(/\s+/g, "_");
}

function parsePuntuacion(value) {
    if (!value || value === "-") return null;
    const normalizado = value.replace(",", ".");
    const numero = Number(normalizado);
    return isNaN(numero) ? null : numero;
}

function claseEstado(estado) {
    switch (estado) {
        case "---":     return "pill-estado---";
        case "Pre-ok":  return "pill-estado-preok";
        case "Ok":      return "pill-estado-ok";
        case "No":      return "pill-estado-no";
        case "Disp":    return "pill-estado-disp";
		case "Leido":   return "pill-estado-disp";
        default:        return "pill-estado---";
    }
}

function clasePuntuacion(p) {
    if (p === null) return "score-none";
    if (p >= 8) return "score-high";
    if (p >= 6) return "score-mid";
    return "score-low";
}

function mostrarMensaje(texto, tipo = "info") {
    let msg = document.getElementById("mp3h-msg");
    if (!msg) {
        msg = document.createElement("div");
        msg.id = "mp3h-msg";
        msg.className = "mp3h-msg";
        document.body.appendChild(msg);
    }

    const iconos = { info: "ℹ️", ok: "✔️", warn: "⚠️", error: "❌" };
    msg.className = "mp3h-msg " + tipo;
    msg.textContent = iconos[tipo] + " " + texto;
    msg.classList.add("show");
    setTimeout(() => msg.classList.remove("show"), 3000);
}

function esFecha(valor) {
    return /^\d{4}-\d{2}-\d{2}$/.test(valor);
}

function parseFechaISO(f) {
    if (!esFecha(f)) return null;
    const [anio, mes, dia] = f.split("-");
    return new Date(anio, mes - 1, dia);
}

const MAPA_CAMPOS = {
    Emision: "Emision Disco",
    Estado: "Estado",
    Genero: "Genero",
    Puntuacion: "Puntuacion",
    Fuente: "Fuente Puntuacion",
    Comentarios: "Comentarios",
    Pos: "Pos",
    Banda: "Banda",
    Disco: "Disco"
};

function actualizarIconoVista() {
    const toggleVista = document.getElementById("toggleVista");
    if (!toggleVista) return;

    if (modoVista === "cards") {
        toggleVista.innerHTML = `
            <svg viewBox="0 0 24 24" class="vista-svg">
				<path 
					d="M3 8V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2M3 8v6m0-6h6m12 0v6m0-6H9m12 6v4a2 2 0 0 1-2 2H9m12-6H9m-6 0v4a2 2 0 0 0 2 2h4m-6-6h6m0-6v6m0 0v6m6-12v12"
					stroke="var(--text)"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					fill="none"
				/>
				<path 
					d="M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2H3V6z"
					fill="var(--text)"
					opacity="0.25"
				/>
			</svg>`;
    } else {
        toggleVista.innerHTML = `
            <svg viewBox="0 0 24 24" class="vista-svg">
				<path d="M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z"/>
			</svg>`;
    }
}

function abrirPanelNotify(html) {
    const panel = document.getElementById("panelNotify");
    const content = document.getElementById("panelNotifyContent");

    content.innerHTML = html;
    panel.classList.add("open");
}

function cerrarPanelNotify() {
    document.getElementById("panelNotify").classList.remove("open");
}

function abrirSinopsisLibro (item) {
	const sinopsis = item.Sinopsis || item.Resumen || "Sin sinopsis disponible.";
	const datoslibro = item.Titulo 
		? `<h2>${item.Autor ? item.Autor + " - " : ""}${item.Titulo}<\h2`
		: "";
	abrirPanelNotify (`
		${datoslibro}
		<br>
		<h3>Sinopsis</h3>
		<div class="panel-sinopsis-texto">${sinopsis}</div>
	`);
}

function obtenerContextoLibroFormulario() {
    return {
        Titulo: document.getElementById("titulo")?.value.trim() || "",
        Autor: document.getElementById("autor")?.value.trim() || "",
        Saga: document.getElementById("saga")?.value.trim() || "",
        Volumen: document.getElementById("volumen")?.value.trim() || ""
    };
}

function escaparHTMLIA(texto = "") {
    return String(texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function resolverInputCampoIA(campo) {
    // Soporta tanto el ID normalizado de "Calificacion (1-5)" como un id="calificacion" directo
    if (campo === "calificacion") {
        return (
            document.getElementById(normalizarId("Calificacion (1-5)")) ||
            document.getElementById("calificacion")
        );
    }
    return document.getElementById(campo) || document.getElementById(normalizarId(campo));
}

function construirPromptCampoLibro(campo, { Titulo, Autor, Saga, Volumen }) {
    const baseLibro = `
		
		Libro:
		- Título: "${Titulo}"
		- Autor: "${Autor}"
		- Saga: "${Saga}"
		- Volumen: "${Volumen}"
		
		Devuelve ÚNICAMENTE el texto en plano. NO devuelvas JSON, NO uses llaves {}, NO pongas el título ni el autor ni el volumen ni la saga.
		
		`.trim();

    switch (campo) {
        case "sinopsis":
            return `
				Eres un editor literario. 
				Escribe una sinopsis clara y atractiva en español (de 3 a 5 oraciones, sin spoilers) para el siguiente libro. Devuelve ÚNICAMENTE el texto de la sinopsis, sin títulos ni comillas envolventes.
				Facilitar la respuesta con el JSON en el campo denominado "sinopsis"
				${baseLibro}
				`.trim();

        case "resumen":
            return `
				Eres un analista literario. 
				Redacta un resumen conciso y estructurado en español (ideas clave, tono y planteamiento general, sin spoilers finales) para el siguiente libro. Devuelve ÚNICAMENTE el texto del resumen, sin introducciones ni markdown innecesario.
				Facilitar la respuesta con el JSON en el campo denominado "resumen"
				${baseLibro}
				`.trim();

        case "genero":
            return `
				Eres un catalogador bibliográfico. 
				Indica el género literario principal (o como máximo dos separados por coma, ej. "Fantasía épica" o "Ciencia ficción, Thriller") para el siguiente libro. Devuelve ÚNICAMENTE el género en texto plano.
				Facilitar la respuesta con el JSON en el campo denominado "genero"
				${baseLibro}
				`.trim();

        case "calificacion":
            return `
				Eres un crítico literario. 
				Estima una calificación numérica del 1 al 5 (con un decimal como máximo, por ejemplo 4.3) según la recepción crítica y de lectores habitual para el siguiente libro. Devuelve ÚNICAMENTE el número (ej. 4.2).
				Facilitar la respuesta con el JSON en el campo denominado "calificacion"
				${baseLibro}
				`.trim();

        default:
            return "";
    }
}

function extraerCampoDeJSON(texto, campo) {
    // 1. Intentar parsear directamente si el texto empieza por {
    try {
        const obj = JSON.parse(texto);
        if (obj && typeof obj === "object") {
            // Buscar clave coincidente ignorando mayúsculas/minúsculas o acentos básicos
            const claves = Object.keys(obj);
            const matchClave = claves.find(k =>
                k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") ===
                campo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            );
            if (matchClave && obj[matchClave] != null) {
                return String(obj[matchClave]);
            }
            // Fallback común si pide sinopsis y viene como resumen, o viceversa
            if (campo === "sinopsis" && obj.resumen) return String(obj.resumen);
            if (campo === "resumen" && obj.sinopsis) return String(obj.sinopsis);
        }
    } catch {
        // Si JSON.parse falla (por ejemplo, hay texto antes/después o saltos de línea sin escapar),
        // intentamos extraer el valor de "sinopsis" con regex como respaldo
        const regex = new RegExp(`"${campo}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`, "i");
        const match = texto.match(regex);
        if (match && match[1]) {
            try {
                return JSON.parse(`"${match[1]}"`);
            } catch {
                return match[1].replace(/\\"/g, '"').replace(/\\n/g, "\n");
            }
        }
    }

    return null;
}

function normalizarValorPropuestaIA(campo, rawTexto) {
    let limpio = String(rawTexto || "")
        .replace(/^```[a-z]*\s*/i, "")
        .replace(/```$/i, "")
        .trim();
		
	// Si parece un objeto JSON, extraer el valor del campo solicitado
    if (limpio.startsWith("{") || limpio.includes(`"${campo}"`)) {
        const extraido = extraerCampoDeJSON(limpio, campo);
        if (extraido !== null) {
            limpio = extraido.trim();
        }
    }
	
    if (
        (limpio.startsWith('"') && limpio.endsWith('"')) ||
        (limpio.startsWith("'") && limpio.endsWith("'"))
    ) {
        limpio = limpio.slice(1, -1).trim();
    }

    if (campo === "calificacion") {
        const match = limpio.replace(",", ".").match(/\d+(\.\d+)?/);
        if (!match) return "";
        const num = Number(match[0]);
        if (!Number.isFinite(num)) return "";
        const clamped = Math.min(5, Math.max(1, num));
        return String(Math.round(clamped * 10) / 10);
    }

    return limpio;
}

function inyectarPanelPropuestaCampoIA(campo, valorPropuesto, { esError = false } = {}) {
    const btnIA = document.querySelector(`.btn-ia-field[data-campo="${campo}"]`);
    const group = btnIA?.closest(".form-group");
    const header = group?.querySelector(".field-header");
    const inputEl = resolverInputCampoIA(campo);

    if (!group || !header || !inputEl) return;

    let panel = group.querySelector(".ia-proposal-box");
    if (!panel) {
        panel = document.createElement("div");
        panel.className = "ia-proposal-box";
        panel.dataset.campo = campo;
        header.insertAdjacentElement("afterend", panel);
    }

    const tieneValorActual = Boolean(String(inputEl.value || "").trim());
    const textoSeguro = escaparHTMLIA(valorPropuesto ?? "");

    panel.innerHTML = `
        <div class="ia-proposal-header">
            <span>${esError ? "Error al consultar IA" : "Propuesta de IA (valida antes de autocompletar)"}</span>
            ${
                !esError && tieneValorActual
                    ? `<small class="ia-aviso-sobrescribir">El campo ya contiene datos</small>`
                    : ""
            }
        </div>
        <div class="ia-proposal-content">${
            textoSeguro ? textoSeguro : "<em>No se obtuvo una sugerencia válida.</em>"
        }</div>
        <div class="ia-proposal-actions">
            ${
                !esError && String(valorPropuesto ?? "").trim() !== ""
                    ? `<button type="button" class="btn-ia-autocompletar">Autocompletar</button>`
                    : ""
            }
            <button type="button" class="btn-ia-descartar">Descartar</button>
        </div>
    `;

    panel.querySelector(".btn-ia-descartar")?.addEventListener("click", () => {
        panel.remove();
    });

    const btnAutocompletar = panel.querySelector(".btn-ia-autocompletar");
    if (btnAutocompletar) {
        btnAutocompletar.addEventListener("click", () => {
            const valorActual = String(inputEl.value || "").trim();
            if (
                valorActual &&
                !confirm(
                    `El campo "${campo}" ya tiene contenido ("${valorActual.slice(0, 60)}${
                        valorActual.length > 60 ? "..." : ""
                    }"). ¿Quieres reemplazarlo por la propuesta de la IA?`
                )
            ) {
                return;
            }

            inputEl.value = String(valorPropuesto);
            inputEl.dispatchEvent(new Event("input", { bubbles: true }));
            inputEl.dispatchEvent(new Event("change", { bubbles: true }));
            inputEl.focus();
            panel.remove();
            mostrarMensaje(`Propuesta aplicada en ${campo}`, "ok");
        });
    }
}

async function solicitarPropuestaCampoIA(campo, contexto) {
    const prompt = construirPromptCampoLibro(campo, contexto);
    const data = await enviarIA(prompt);

    if (data?.error) {
        throw new Error(data.message || "Error al consultar la IA.");
    }

    const textoIA =
        data?.response ??
        data?.result?.response ??
        data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textoIA) {
        throw new Error("La IA no devolvió contenido.");
    }

    return normalizarValorPropuestaIA(campo, textoIA);
}

// =====================
// Carga de datos
// =====================

async function cargarDatos() {
    try {
        const res = await fetch(WORKER + "/" + CFG.json, {
            headers: { "X-API-Key": CFG.apiKey || "" }
        });
        const data = await res.json();

        datos = Array.isArray(data) ? data : [];
// Sincronizar selectores con los valores por defecto de CFG si existen
        const sortFieldEl = document.getElementById("sortField");
        const sortDirEl = document.getElementById("sortDir");

        if (sortFieldEl && CFG.defaultSortField) {
            sortFieldEl.value = CFG.defaultSortField;
        }
        if (sortDirEl && CFG.defaultSortDir) {
            sortDirEl.value = CFG.defaultSortDir;
        }
		
		const groupFieldEl = document.getElementById("groupField");
		if (groupFieldEl && CFG.defaultGroupField !== undefined) {
			groupFieldEl.value = CFG.defaultGroupField;
		}
        cargarFiltrosGenericos();
        render();
    } catch (err) {
        const count = document.getElementById("count");
        if (count) count.textContent = "Error cargando JSON: " + err;
    }
}

// =====================
// Filtros genéricos
// =====================

let estadosSeleccionados = CFG.estadosSeleccionados // personalizado por pagina
//let estadosSeleccionados = ["---", "Pre-ok", "Ok"];

function cargarFiltrosGenericos() {
    const selectGenero = document.getElementById("filterGenero");
    if (!selectGenero) return;

    const generos = Array.from(
        new Set(
            datos
                .map(d => d.Genero || "")
                .flatMap(g =>
                    g
                        .split(",")
                        .map(x => normalizar(x.trim()))
                        .filter(x => x !== "")
                )
        )
    ).sort((a, b) => a.localeCompare(b, "es"));

    generos.forEach(g => {
        const opt = document.createElement("option");
        opt.value = g;
        opt.textContent = g;
        selectGenero.appendChild(opt);
    });

    // multifiltro estado
    const estadoPills = document.querySelectorAll("#filterEstado .pill");
    estadoPills.forEach(pill => {
        const value = pill.dataset.value;
        if (estadosSeleccionados.includes(value)) {
            pill.classList.add("selected");
        }
        pill.addEventListener("click", () => {
            if (estadosSeleccionados.includes(value)) {
                estadosSeleccionados = estadosSeleccionados.filter(v => v !== value);
                pill.classList.remove("selected");
            } else {
                estadosSeleccionados.push(value);
                pill.classList.add("selected");
            }
            render();
        });
    });
}

// =====================
// Render genérico
// =====================

const grid = document.getElementById("grid");

function filtrarGenerico() {
    const q = normalizar(document.getElementById("search")?.value || "");
    const g = document.getElementById("filterGenero")?.value || "";
    const campoGenero = "Genero";

    return datos.filter(item => {
        const textoCoincide =
            !q ||
            CFG.campos.some(c =>
                normalizar(item[c] || "").includes(q)
            );

        const genero = normalizar(item[campoGenero] || "");
        const coincideGenero =
            !g ||
            genero
                .split(",")
                .map(x => x.trim())
                .includes(normalizar(g));

        const estado = (item.Estado && item.Estado.trim() !== "") ? item.Estado : "---";
        const coincideEstado =
            estadosSeleccionados.length === 0 ||
            estadosSeleccionados.includes(estado);

        return textoCoincide && coincideGenero && coincideEstado;
    });
}

function ordenarGenerico(filtrados) {
	const sortFieldEl = document.getElementById("sortField");
    const sortDirEl = document.getElementById("sortDir");

    const campoUI = sortFieldEl ? (sortFieldEl.value || CFG.defaultSortField || "") : (CFG.defaultSortField || "");
    const dir = sortDirEl ? (sortDirEl.value || CFG.defaultSortDir || "asc") : (CFG.defaultSortDir || "asc");

    const campo = MAPA_CAMPOS[campoUI] || campoUI;

    if (!campo) return filtrados;
    if (!CFG.campos.includes(campo)) return filtrados;

//----------------------------------------
//     Opcion escalabe por tipo de datos
//----------------------------------------
	return filtrados.sort((a, b) => {

        const A = a[campo];
        const B = b[campo];

        // 1. ORDENAR FECHAS AUTOMÁTICAMENTE
        if (esFecha(A) && esFecha(B)) {
            const fechaA = parseFechaISO(A);
            const fechaB = parseFechaISO(B);

            if (!fechaA && !fechaB) return 0;
            if (!fechaA) return 1;
            if (!fechaB) return -1;

            return dir === "asc" ? fechaA - fechaB : fechaB - fechaA;
        }

        // 2. ORDENAR NÚMEROS AUTOMÁTICAMENTE
        if (!isNaN(A) && !isNaN(B)) {
            const numA = Number(A);
            const numB = Number(B);
            return dir === "asc" ? numA - numB : numB - numA;
        }

        // 3. ORDENAR TEXTO
        const strA = (A || "").toString().toLowerCase();
        const strB = (B || "").toString().toLowerCase();

        if (strA < strB) return dir === "asc" ? -1 : 1;
        if (strA > strB) return dir === "asc" ? 1 : -1;
        return 0;
    });

}

// =====================
// Renderizadores por tipo
// =====================

function generarTarjetasDiscos(filtrados) {
    grid.innerHTML = "";
    filtrados.forEach(item => {
        const estado = (item.Estado || "").toString();
        const genero = item.Genero || "";
        const puntuacion = parsePuntuacion(item.Puntuacion);
        const comentarios = item.Comentarios || "";
        const emision = item["Emision Disco"] || "";
        const fuente = item["Fuente Puntuacion"] || "";

        let fechaEmisionFormato = "<em>Sin fecha</em>";
        let noEmitido = false;

        if (emision) {
            const [anio, mes, dia] = emision.split("-");
            const fechaEmision = new Date(anio, mes - 1, dia);
            fechaEmisionFormato = fechaEmision.toLocaleDateString(
                "es-ES",
                { day: "2-digit", month: "2-digit", year: "numeric" }
            );
            const hoy = new Date();
            const fechaHoy = new Date(
                `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`
            );
            noEmitido = fechaEmision && fechaEmision > fechaHoy;
        }

        const card = document.createElement("div");
        card.className = "card";

        const clase = claseEstado(estado);
        if (clase) card.classList.add(clase.replace("pill-", ""));

        card.innerHTML = `
            <div class="card-header">
                <div>
					<div class="card-subtitle score-none">${item.Pos}  </div>
                    <div class="card-title">${item.Banda}</div>
                    <div class="card-subtitle">${item.Disco || ""}</div>
                </div>
					${
						esAdmin
							? `
							<div class="edit-btn" onclick="location.href='${CFG.formulario}?pos=${item.Pos}&origen=${location.pathname}'">
								<svg viewBox="0 0 24 24" class="edit-icon">
									<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"/>
								</svg>
							</div>

							<div class="delete-btn accion-eliminar" data-pos="${item.Pos}" onclick="eliminar('${item.Pos}')">
								<svg viewBox="0 0 24 24" class="delete-icon">
									<path d="M6 7h12l-1 12H7L6 7zm5-3h2l1 1h5v2H4V5h5l1-1z"/>
								</svg>
							</div>
							`
							: ""
					}
                <div>
                    <span class="pill pill-genero">${genero}</span>
                </div>
            </div>
            <div class="card-body">
                ${
                    emision
                        ? noEmitido
                            ? `<span class="pill-emision no">${fechaEmisionFormato}</span>`
                            : `<span class="pill-emision">${fechaEmisionFormato}</span>`
                        : "<em>Sin fecha</em>"
                }
                <span class="pill ${claseEstado(estado)}">
                    ${estado || "---"}
                </span>
                <br><br>
                <span class="card-body-comment">${comentarios}</span>
            </div>
            <div class="card-footer">
                <span class="score ${clasePuntuacion(puntuacion)}">
                    ${puntuacion !== null ? puntuacion : "-"}
                </span>
                <span class="score-source">
                    ${fuente !== "" ? `(${fuente})` : ""}
                </span>
            </div>
        `;
		if(esAdmin){
			// Botón IA
			const btnIA = document.createElement("button");
			btnIA.className = "btn-ia";
			btnIA.textContent = "";

			// Disparador: envía banda y disco
			btnIA.onclick = () => {
				cargarIA_mp3h({
					Banda: item.Banda,
					Disco: item.Disco || null
				});
			};
			card.appendChild(btnIA);
		};
        grid.appendChild(card);
    });
}

function generarTarjetasNuevos(filtrados) {
    grid.innerHTML = "";
    filtrados.forEach(item => {
        const estado = item.Estado || "---";
        const genero = item.Genero || "";
        const comentarios = item.Comentarios || "";

        const card = document.createElement("div");
        card.className = "card";

        const clase = claseEstado(estado);
        if (clase) card.classList.add(clase.replace("pill-", ""));

        card.innerHTML = `
            <div class="card-header">
				<div class="card-subtitle score-none">${item.Pos}  </div>
                <div class="card-title">${item.Banda}</div>
					${
						esAdmin
							? `
							<div class="edit-btn" onclick="location.href='${CFG.formulario}?pos=${item.Pos}&origen=${location.pathname}'">
								<svg viewBox="0 0 24 24" class="edit-icon">
									<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"/>
								</svg>
							</div>

							<div class="delete-btn accion-eliminar" data-pos="${item.Pos}">
								<svg viewBox="0 0 24 24" class="delete-icon">
									<path d="M6 7h12l-1 12H7L6 7zm5-3h2l1 1h5v2H4V5h5l1-1z"/>
								</svg>
							</div>
							`
							: ""
					}
                <span class="pill pill-genero">${genero}</span>
            </div>
            <div class="card-body">
                <span class="pill ${claseEstado(estado)}">
                    ${estado}
                </span>
                <br><br>
                <span class="card-body-comment">${comentarios}</span>
            </div>
        `;
        grid.appendChild(card);
    });
}

function generarTablaDiscos(filtrados) {
    let html = `
    <table class="tabla-mp3h">
        <thead>
            <tr>
                <th>#</th>
                <th>Banda</th>
                <th>Disco</th>
                <th>Género</th>
                <th>Estado</th>
                <th>Emisión</th>
                <th class="puntuacion-col">            
					<svg class="estrella-head" viewBox="0 0 24 24">
						<path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
					</svg>
				</th>
                <th>Comentarios</th>
				<th></th>
            </tr>
        </thead>
        <tbody>
    `;

    filtrados.forEach(item => {
        const estado = (item.Estado || "").toString();
        const genero = item.Genero || "";
		const puntuacion = parsePuntuacion(item.Puntuacion);
        const comentarios = item.Comentarios || "";
        const emision = item["Emision Disco"] || "";
		const fuente = item["Fuente Puntuacion"] || "";
		
		const [anio, mes, dia]=emision.split('-');
		const fechaEmision = new Date(anio, mes - 1, dia);
		const fechaEmisionFormato = fechaEmision.toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'});
        const hoy = new Date();
		const fechaHoy = new Date(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`);
        const noEmitido = fechaEmision && fechaEmision > fechaHoy;
		
		const info_ia = {Banda: item.Banda,Disco: item.Disco};

        html += `
        <tr class="${claseEstado(estado).replace("pill-", "")}">
            <td>${item.Pos}</td>
            <td>${item.Banda}</td>
            <td>${item.Disco}</td>
            <td>${item.Genero || "-"}</td>
            <td><span class="pill ${claseEstado(estado)}">
					${estado || "---"}
				</span></td>
            <td>
				<span class="pill-emision">
					${
						emision
							? noEmitido
								? `<span class="pill-emision no">${fechaEmisionFormato}</span> `
								: `<span class="pill-emision">${fechaEmisionFormato}</span> `
							: "<em>Sin fecha</em>"
					}
				</span>
			</td>
            <td>
				<div class="score ${clasePuntuacion(puntuacion)}"> 
					${puntuacion !== null ? puntuacion : "-"}
				</div>
				<div class="score-source">${fuente}</div></td>
            <td><span class="card-body-comment">${item.Comentarios || ""}</span></td>
            <td>
				<div class="acciones">
					${
						esAdmin
							? `
							<!-- Editar -->
							<div onclick="location.href='${CFG.formulario}?pos=${item.Pos}&origen=${location.pathname}'">
								<svg viewBox="0 0 24 24">
									<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"/>
								</svg>
							</div>
							<!-- Eliminar -->
							<div class="accion-eliminar" data-pos="${item.Pos}">
								<svg viewBox="0 0 24 24">
									<path d="M6 7h12l-1 12H7L6 7zm5-3h2l1 1h5v2H4V5h5l1-1z"/>
								</svg>
							</div>
							<!-- IA -->
							<div class="accion-ia" data-pos="${item.Pos}" onclick="cargarIA_mp3h({ Banda: '${item.Banda}', Disco: '${item.Disco}'})">
								<svg viewBox="0 0 24 24">
									<path d="M11 9h2V7h-2m1 13c-4.41 0-8-3.59-8-8s3.59-8 8-8s8 3.59 8 8s-3.59 8-8 8m0-18A10 10 0 0 0 2 12a10 10 0 0 0 10 10a10 10 0 0 0 10-10A10 10 0 0 0 12 2m-1 15h2v-6h-2z">
									</path>
								</svg>
							</div>
							`
							: ""
					}
				</div>
            </td>			
        </tr>`;
    });

    html += "</tbody></table>";

    grid.innerHTML = html;
}

function generarTablaNuevos(filtrados) {
    let html = `
    <table class="tabla-mp3h">
        <thead>
            <tr>
                <th>#</th>
                <th>Banda</th>
                <th>Género</th>
                <th>Estado</th>
                <th>Comentarios</th>
				<th></th>
            </tr>
        </thead>
        <tbody>
    `;

    filtrados.forEach(item => {
        const estado = (item.Estado || "").toString();
        const genero = item.Genero || "";
        const comentarios = item.Comentarios || "";

        html += `
        <tr class="${claseEstado(estado).replace("pill-", "")}">
            <td>${item.Pos}</td>
            <td>${item.Banda}</td>
            <td>${item.Genero || "-"}</td>
            <td><span class="pill ${claseEstado(estado)}">
					${estado || "---"}
				</span>
			</td>
            <td><span class="card-body-comment">${item.Comentarios || ""}</span></td>
            <td>
				<div class="acciones">
					${
						esAdmin
							? `
							<!-- Editar -->
							<div onclick="location.href='${CFG.formulario}?pos=${item.Pos}&origen=${location.pathname}'">
								<svg viewBox="0 0 24 24">
									<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"/>
								</svg>
							</div>
							<!-- Eliminar -->
							<div class="accion-eliminar" data-pos="${item.Pos}"">
								<svg viewBox="0 0 24 24">
									<path d="M6 7h12l-1 12H7L6 7zm5-3h2l1 1h5v2H4V5h5l1-1z"/>
								</svg>
							</div>
							`
							: ""
					}
				</div>
            </td>			
        </tr>`;
    });

    html += "</tbody></table>";

    grid.innerHTML = html;
}

function crearTarjetaLibroHTML(item, ocultarAutor = false) {
    const estado = item.Estado || "---";
    const genero = item.Genero || "";

    const card = document.createElement("div");
    card.className = "card estado---";
	
    if (estado==="Leido") card.classList.add("libro-leido");
	
	const textoSinopsis = item.Sinopsis || item.Resumen || "";

    card.innerHTML = `
        <div class="card-header">
            <div>
                <div class="card-subtitle score-none">${item.Pos}</div>
                ${
                    ocultarAutor
                        ? `<div class="card-title">${item.Titulo || ""}</div>`
                        : `<div class="card-title">${item.Autor || ""}</div>
                           <div class="card-subtitle">${item.Titulo || ""}</div>`
                }
            </div>
            ${
                esAdmin
                    ? `
					<div class="edit-btn" onclick="location.href='${CFG.formulario}?pos=${item.Pos}&origen=${location.pathname}'">
						<svg viewBox="0 0 24 24" class="edit-icon">
							<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z"/>
						</svg>
					</div>
					
                    <div class="delete-btn accion-eliminar" data-pos="${item.Pos}" onclick="eliminar('${item.Pos}')">
                        <svg viewBox="0 0 24 24" class="delete-icon">
                            <path d="M6 7h12l-1 12H7L6 7zm5-3h2l1 1h5v2H4V5h5l1-1z"/>
                        </svg>
                    </div>
                    `
                    : ""
            }
            <div>
                <span class="pill pill-genero">${genero}</span>
            </div>
        </div>
        <div class="card-body">
            <span class="pill ${claseEstado(estado)}">
                ${estado || "---"}
            </span>
            ${
				textoSinopsis
					? `<span class="card-body-comment sinopsis-preview">${textoSinopsis}</span>
					  <div type ="buttom" class = "btn-ver-sinopsis">Leer siposis</div>`
					: ""
			}
        </div>
        <div class="card-footer">
            <span>
                ${item["Calificacion (1-5)"] !== null ? item["Calificacion (1-5)"] : "-"} ⭐
            </span>
            <span class="score-source">
                ${item.Saga || ""} (${item.Volumen || ""})
            </span>
        </div>
    `;
/*
<br><br>
<span class="card-body-comment">${item.Resumen || ""}</span>
*/
    if (esAdmin) {
        const btnIA = document.createElement("button");
        btnIA.className = "btn-ia accion-ia-libros";
        btnIA.textContent = "";
        btnIA.onclick = () => cargarIA_libros(item);
        card.appendChild(btnIA);
    }
	
	const btnSinopsis = card.querySelector(".btn-ver-sinopsis");
	if (btnSinopsis) {
		btnSinopsis.onclick = (e) => {
			e.stopPropagation();
			abrirSinopsisLibro(item);
		}
	}
	
    return card;
}

function generarTarjetasLibros(filtrados) {
    grid.innerHTML = "";
    if (filtrados.length === 0) return;

    const groupFieldEl = document.getElementById("groupField");
    const campoAgrupacion = groupFieldEl
        ? groupFieldEl.value
        : (CFG.defaultGroupField || "");

    // CASO: Sin agrupación (vacío) -> Renderizado plano de tarjetas
    if (!campoAgrupacion || !CFG.campos.includes(campoAgrupacion)) {
        filtrados.forEach(item => {
            grid.appendChild(crearTarjetaLibroHTML(item, false));
        });
        return;
    }

    // CASO: Con agrupación por el campo seleccionado
    const etiquetaVacio = `Sin ${campoAgrupacion.toLowerCase()}`;
    const agrupados = filtrados.reduce((acc, item) => {
        const valorRaw = (item[campoAgrupacion] || "").toString().trim();
        const clave = valorRaw !== "" ? valorRaw : etiquetaVacio;
        if (!acc[clave]) acc[clave] = [];
        acc[clave].push(item);
        return acc;
    }, {});

    const clavesOrdenadas = Object.keys(agrupados).sort((a, b) => {
        if (a === etiquetaVacio) return 1;
        if (b === etiquetaVacio) return -1;
        return a.localeCompare(b, "es", { sensitivity: "accent" });
    });

    const ocultarAutorEnCard = campoAgrupacion === "Autor";

    clavesOrdenadas.forEach(grupo => {
        const itemsGrupo = agrupados[grupo];

        const seccionGrupo = document.createElement("div");
        seccionGrupo.className = "grupo-container";

        const headerGrupo = document.createElement("div");
        headerGrupo.className = "grupo-header";
        headerGrupo.innerHTML = `
            <span>${grupo}</span>
            <span class="grupo-count">${itemsGrupo.length}</span>
        `;
        seccionGrupo.appendChild(headerGrupo);

        const gridGrupo = document.createElement("div");
        gridGrupo.className = "grupo-grid";

        itemsGrupo.forEach(item => {
            gridGrupo.appendChild(crearTarjetaLibroHTML(item, ocultarAutorEnCard));
        });

        seccionGrupo.appendChild(gridGrupo);
        grid.appendChild(seccionGrupo);
    });
}

function OLD_generarTarjetasLibros(filtrados) {
    grid.innerHTML = "";
    filtrados.forEach(item => {
        const estado = item.Estado || "---";
        const genero = item.Genero || "";
        //const comentarios = item.Comentarios || "";

        const card = document.createElement("div");
        card.className = "card estado---";

        //const clase = claseEstado(estado);
        //if (clase) card.classList.add(clase.replace("pill-", ""));
		
        card.innerHTML = `
            <div class="card-header">
                <div>
					<div class="card-subtitle score-none">${item.Pos}  </div>
                    <div class="card-title">${item.Autor}</div>
                    <div class="card-subtitle">${item.Titulo || ""}</div>
                </div>
					${
						esAdmin
							? `

							<div class="delete-btn accion-eliminar" data-pos="${item.Pos}" onclick="eliminar('${item.Pos}')">
								<svg viewBox="0 0 24 24" class="delete-icon">
									<path d="M6 7h12l-1 12H7L6 7zm5-3h2l1 1h5v2H4V5h5l1-1z"/>
								</svg>
							</div>
							`
							: ""
					}
                <div>
                    <span class="pill pill-genero">${genero}</span>
                </div>
            </div>
            <div class="card-body">

                <span class="pill ${claseEstado(estado)}">
                    ${estado || "---"}
                </span>
                <br><br>
                <span class="card-body-comment">${item.Resumen}</span>
            </div>
            <div class="card-footer">
                <span>
                    ${item["Calificacion (1-5)"] !== null ? item["Calificacion (1-5)"] : "-"}
                </span>
                <span class="score-source">
                    ${item.Saga}
                </span>
            </div>
        `;
		if(esAdmin){
			// Botón IA
			const btnIA = document.createElement("button");
			btnIA.className = "btn-ia accion-ia-libros";
			btnIA.textContent = "";

			// Disparador: envía banda y disco
			btnIA.onclick = () => {
				cargarIA_libros(item);
			};
			card.appendChild(btnIA);
		};
        grid.appendChild(card);
    });
}

const RENDERERS = {
    discos: {
        cards: generarTarjetasDiscos,
        table: generarTablaDiscos
    },
    nuevosgrupos: {
        cards: generarTarjetasNuevos,
        table: generarTablaNuevos
    },
	librosjjtl: {
		cards: generarTarjetasLibros,
        table: generarTarjetasLibros
	}
};

// =====================
// Render principal
// =====================

function render() {
    const count = document.getElementById("count");
    let filtrados = filtrarGenerico();
    filtrados = ordenarGenerico(filtrados);

    if (count) count.textContent = `${filtrados.length} resultado(s)`;

    const renderer = RENDERERS[CFG.tipo][modoVista] || generarTarjetasDiscos;
    renderer(filtrados);
}

// =====================
// Eventos
// =====================

function iniciarEventosIndex() {
    const search = document.getElementById("search");
    const filterGenero = document.getElementById("filterGenero");
    const sortField = document.getElementById("sortField");
    const sortDir = document.getElementById("sortDir");
    const btnReset = document.getElementById("btnReset");
    const toggleVista = document.getElementById("toggleVista");
	//Para el menu navegacion
	const btnNavMenu = document.getElementById("btnNavMenu");
    const navDropdownMenu = document.getElementById("navDropdownMenu");
	const groupField = document.getElementById("groupField");
	
	if (groupField) groupField.addEventListener("change", render);

    // ==========================
    // ACCIONES CARD / TABLE
    // ==========================
	if(grid){
		grid.addEventListener("click", (e) =>{
			//Eliminar
			const btnEliminar = e.target.closest(".accion-eliminar");
			if(btnEliminar){
				eliminar(btnEliminar.dataset.pos);
				return;
			}
			// IA
			const btnIA = e.target.closest(".accion-ia");
			if(btnIA){
				const item = datos.find(
					d => String(d.Pos) === String(btnIA.dataset.pos)
				);
				if(!item) return;
				cargarIA_mp3h({
                    Banda: item.Banda,
                    Disco: item.Disco || null
                });
				return;
			}
			/*const btnIAlibros = e.target.closest(".accion-ia-libros");
			if(btnIAlibros){
				const item = datos.find(
					d => String(d.Pos) === String(btnIAlibros.dataset.pos)
				);
				if(!item) return;
				cargarIA_libros(item);
				return;
			}*/
		});
	}

    // ==========================
    // Menu Navegacion
    // ==========================	
	    if (btnNavMenu && navDropdownMenu) {
        // Abrir / cerrar menú al hacer clic en el icono
        btnNavMenu.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = navDropdownMenu.classList.toggle("show");
            btnNavMenu.classList.toggle("active", isOpen);
        });

        // Cerrar al hacer clic fuera del menú
        window.addEventListener("click", (e) => {
            if (!navDropdownMenu.contains(e.target) && !btnNavMenu.contains(e.target)) {
                navDropdownMenu.classList.remove("show");
                btnNavMenu.classList.remove("active");
            }
        });

        // Cerrar al pulsar la tecla Escape
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                navDropdownMenu.classList.remove("show");
                btnNavMenu.classList.remove("active");
            }
        });
    }

    // ==========================
    // CAMBIO DE VISTA
    // ==========================

    if (toggleVista) {
        toggleVista.addEventListener("click", () => {
            modoVista = modoVista === "cards" ? "table" : "cards";
			actualizarIconoVista(); // si usas icono dinámico
            render();
        });
    }

    if (search) search.addEventListener("input", render);
    if (filterGenero) filterGenero.addEventListener("change", render);
    if (sortField) sortField.addEventListener("change", render);
    if (sortDir) sortDir.addEventListener("change", render);
/*

const texto ="update?dataset=nuevosgrupos";
const querystring= texto.includes("?") ? texto.split("?")[1] : texto;
const parametros = new URLSearchParams(querystring);
//const parametros = New URLSearchParams(querystring);
const dataset=parametros.get('dataset');

*/

    if (btnReset && CFG.tipo === "discos") {
        btnReset.onclick = async () => {
            if (!confirm("¿Seguro que quieres reimportar el JSON desde GitHub?\nEsto sobrescribirá todos los datos del KV.")) {
                return;
            }
            try {
                const res = await fetch(WORKER + "/import?dataset=" + dataset, { method: "POST" });
                const txt = await res.text();
                mostrarMensaje("KV reseteado:\n" + txt);
                cargarDatos();
            } catch (err) {
                alert("Error al importar JSON: " + err);
            }
        };
    }
}

// =====================
// Eliminar genérico
// =====================

async function eliminar(pos) {
    if (!confirm("¿Seguro que quieres eliminar este registro?")) return;

    const nuevos = datos.filter(d => d.Pos != pos);

    await fetch(WORKER + "/" + CFG.update, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevos)
    });

    datos = nuevos;
    render();
}

// ===============================
//  FORMULARIO ESCALABLE
// ===============================
async function iniciarFormulario() {
    const params = new URLSearchParams(location.search);
    const pos = params.get("pos");
	const origen = params.get("origen") || "index.html";

    const dataset = MP3H_FORM.dataset;
    const campos = MP3H_FORM.campos;
	
	if (!esAdmin) {
    document.querySelectorAll("input, textarea, select")
        .forEach(el => el.disabled = true);
	}

	if (!esAdmin) {
		const btnActualizar = document.getElementById("btnActualizar");
		const btnEliminar = document.getElementById("btnEliminar");

		if (btnActualizar) btnActualizar.style.display = "none";
		if (btnEliminar) btnEliminar.style.display = "none";
	}


    // 1. Cargar datos del dataset
    const res = await fetch(WORKER + "/get?dataset=" + dataset, {
        headers: { "X-API-Key": CFG.apiKey }
    });

    datos = await res.json();

    let modo = pos ? "edit" : "add";
    let idx = -1;

    // ===============================
    //  SLIDER DE PUNTUACIÓN (si existe)
    // ===============================
    const slider = document.getElementById("puntuacion");
    const sliderEnabled = document.getElementById("puntuacionEnabled");
    const sliderValue = document.getElementById("rangeValue");
    const fuenteInput = document.getElementById(normalizarId("Fuente Puntuacion"));

    function actualizarEstadoPuntuacion() {
        if (!slider || !sliderEnabled || !fuenteInput) return;

        const enabled = sliderEnabled.checked;

        slider.disabled = !enabled;
        fuenteInput.disabled = !enabled;

        sliderValue.textContent = enabled ? slider.value : "";
    }

    function actualizarValorPuntuacion(v) {
        if (sliderValue) sliderValue.textContent = v;
    }

    if (slider && sliderEnabled) {
        slider.addEventListener("input", () => actualizarValorPuntuacion(slider.value));
        sliderEnabled.addEventListener("change", actualizarEstadoPuntuacion);
    }
    // ===============================
    //  BOTONES IA
    // ===============================
	if(esAdmin && !iniciarFormulario._iaVinculada){
		iniciarFormulario._iaVinculada=true;
		document.addEventListener("click", async (event) => {
			const btn = event.target.closest(".btn-ia-field");
			if(!btn) return;
			
			const campo = btn.dataset.campo;
			if(!CAMPOS_IA_FORMULARIO_LIBROS.has(campo)) return;
			
			const contexto = obtenerContextoLibroFormulario();
			if(!contexto.Titulo){
				alert("Escribe primero el Título del libro para pedir una propuesta a la IA.");
                document.getElementById("titulo")?.focus();
                return;
			}
		
			const textoOriginal = btn.textContent;
            btn.disabled = true;
            btn.textContent = "⏳";
			
			try {
				const valorPropuesto = await solicitarPropuestaCampoIA(campo,contexto);
				inyectarPanelPropuestaCampoIA(campo, valorPropuesto, {esError: false});
			} catch (err) {
                inyectarPanelPropuestaCampoIA(campo, err.message || "Error inesperado", {
                    esError: true
                });
            } finally {
                btn.disabled = false;
                btn.textContent = textoOriginal || "✨";
            }
			
		
		});
	}
	
	
    // ===============================
    //  MODO EDICIÓN
    // ===============================
    if (modo === "edit") {
        idx = datos.findIndex(r => String(r.Pos) === String(pos));

        if (idx < 0) {
            alert("No se encontró el registro con Pos=" + pos);
            return;
        }

        const registro = datos[idx];

        // Rellenar campos dinámicamente
        campos.forEach(campo => {
            const input = document.getElementById(normalizarId(campo));
            if (input) input.value = registro[campo] || "";
        });

        // Slider si existe
        if (slider && sliderEnabled) {
            const tienePuntuacion = registro.Puntuacion && registro.Puntuacion !== "";

            sliderEnabled.checked = tienePuntuacion;
            slider.value = tienePuntuacion ? registro.Puntuacion : 0;
            fuenteInput.value = tienePuntuacion ? (registro["Fuente Puntuacion"] || "") : "";

            actualizarValorPuntuacion(tienePuntuacion ? registro.Puntuacion : "");
            actualizarEstadoPuntuacion();
        }

    } else {
        // ===============================
        //  MODO AÑADIR
        // ===============================
        const posiciones = datos.map(r => Number(r.Pos)).filter(n => !isNaN(n));
        let nextPos = posiciones.length ? Math.max(...posiciones) + 1 : 1;
        while (posiciones.includes(nextPos)) nextPos++;

        const posInput = document.getElementById("Pos");
        if (posInput) posInput.value = nextPos;

        // Inicializar campos
        campos.forEach(campo => {
            const input = document.getElementById(campo);
            if (!input) return;
			
			if (campo === "Pos") return; //excepción

            if (campo === "Estado") input.value = "---";
            else input.value = "";
        });

        // Slider si existe
        if (slider && sliderEnabled) {
            sliderEnabled.checked = false;
            slider.value = 0;
            actualizarValorPuntuacion(0);

            if (fuenteInput) fuenteInput.value = "";
            actualizarEstadoPuntuacion();
        }
    }

    // ===============================
    //  GUARDAR REGISTRO
    // ===============================
    async function guardar() {
        const nuevo = {};

        // Leer todos los campos dinámicamente
        campos.forEach(campo => {
            const input = document.getElementById(normalizarId(campo));
            nuevo[campo] = input ? input.value : "";
        });

        // Manejo especial de puntuación si existe
        if (slider && sliderEnabled) {
            nuevo.Puntuacion = sliderEnabled.checked ? slider.value : "";
            nuevo["Fuente Puntuacion"] = sliderEnabled.checked ? fuenteInput.value : "";
        }

        // Validar Pos
        const nuevoPos = Number(nuevo.Pos);
        if (isNaN(nuevoPos) || nuevoPos <= 0) {
            alert("Pos debe ser un número válido");
            return;
        }

        // Comprobar duplicados
        const existe = datos.some((r, i) =>
            Number(r.Pos) === nuevoPos && i !== idx
        );

        if (existe) {
            alert("El valor de Pos ya existe");
            return;
        }

        // Insertar o actualizar
        if (modo === "edit") datos[idx] = nuevo;
        else datos.push(nuevo);

        // Guardar en KV
        await fetch(WORKER + "/update?dataset=" + dataset, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-API-Key": CFG.apiKey
            },
            body: JSON.stringify(datos)
        });

        mostrarMensaje("Registro guardado", "ok");

        setTimeout(() => {
            location.href = origen;
        }, 800);
    }

    // Eventos del formulario
    const btnGuardar = document.getElementById("btnGuardar");
    const btnGuardarMobile = document.getElementById("btnGuardarMobile");

    if (btnGuardar) btnGuardar.onclick = () => {
		if (!esAdmin) return alert("No tienes permisos para guardar.");
		guardar();
	};
    if (btnGuardarMobile) btnGuardarMobile.onclick = () => {
		if (!esAdmin) return alert("No tienes permisos para guardar.");
		guardar();
	};
	
	if (!esAdmin) {
		
		if (btnGuardar) btnGuardar.style.display = "none";
		if (btnGuardarMobile) btnGuardarMobile.style.display = "none";
	}
}


// =====================
// Inicio
// =====================

document.addEventListener("DOMContentLoaded", () => {
	// Si la página define MP3H_FORM → iniciar formulario
    if (window.MP3H_FORM) {
        iniciarFormulario();
        return;
    }
    cargarDatos();
    iniciarEventosIndex();
});

// Panel deslizante de filtros
const panel = document.getElementById("panelFiltros");
const btnPanel = document.getElementById("btnPanel");
const closePanel = document.getElementById("closePanel");

if (btnPanel && panel) {

	btnPanel.addEventListener("click", (e) => {
		e.stopPropagation(); // evita que el click cierre el panel inmediatamente
		panel.classList.toggle("open");
		btnPanel.classList.toggle("active");
	});

	// Cerrar al hacer clic fuera
	document.addEventListener("click", (e) => {
		if (!panel.contains(e.target) && !btnPanel.contains(e.target)) {
			panel.classList.remove("open");
			btnPanel.classList.remove("active");
		}
	});

	closePanel.addEventListener("click", () => {
		panel.classList.remove("open");
		btnPanel.classList.remove("active");
	});

	document.getElementById("panelNotifyClose").addEventListener("click", () => {
		cerrarPanelNotify();
	});
}
// =====================
// Peticiones IA
// =====================

async function enviarIA(prompt) {
    try {
        const response = await fetch("https://mp3h-backend.josejaviertroncoso.workers.dev/ia", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ prompt })
        });

        if (!response.ok) {
            throw new Error("Error en la petición IA: " + response.status);
        }

        const data = await response.json();
        return data;

    } catch (error) {
        console.error("Error IA:", error);
        return { error: true, message: error.message };
    }
}

async function cargarIA_mp3h(item) {
	
	abrirPanelNotify(`
        <div style="text-align:center; padding-top:20px;">
            <div class="spinner"></div>
            <p>Cargando información IA...</p>
        </div>
    `);
	
    const banda = item.Banda;
    const disco = item.Disco;
	const anoActual = new Date().getFullYear();

    const prompt = `
Actúa exactamente como el asistente oficial de Gemini Web.

Tu estilo debe ser:
- claro, ordenado y fácil de leer
- conversacional pero profesional
- explicativo sin ser redundante
- estructurado en secciones cuando sea útil
- con contexto adicional relevante
- con ejemplos cuando mejoren la comprensión
- evitando frases robóticas o demasiado técnicas
- evitando respuestas excesivamente breves
- evitando respuestas excesivamente largas
- corrigiendo ambigüedades del usuario de forma natural
- añadiendo detalles útiles aunque no se pidan explícitamente
- manteniendo un tono amable, seguro y confiado

IMPORTANTE:
- Si el usuario pide datos, ofrécelos con claridad.
- Si el usuario pide análisis, razona paso a paso.
- Si el usuario pide opinión, ofrece una opinión equilibrada y razonada.
- Si el usuario pide estructura, usa listas y subtítulos.
- Si el usuario pide texto para mostrar en UI, devuélvelo limpio y sin ruido.
- Si el usuario pide JSON, devuélvelo como JSON válido sin texto adicional.

Nunca digas que eres un modelo de lenguaje.  
Nunca digas que no tienes acceso a internet.  
Nunca digas “como IA”.  
Responde como Gemini Web: natural, útil y directo.

Ahora responde a esta petición del usuario:
Eres un asistente que devuelve SIEMPRE JSON válido.
Eres un experto musical.

Quiero información sobre:
- Banda: "${banda}"
- Disco: "${disco}"

Devuélveme:
1) Listado de canciones del disco (si existe).
2) Conciertos programados por España (Spain) en ${anoActual}.
3) Fechas y ciudades si las hay.
4) Nivel de certeza de la información.
5) Resumen breve de la banda (4–6 frases).
6) Mejores discos de la banda (lista de 3–5 álbumes reales).
7) Bandas similares (lista de 3–6 nombres con relación de estilo).
8) Curiosidades sobre la banda (2–4 datos interesantes y relevantes).

Formato de salida SIEMPRE en JSON:

{
  "banda": "",
  "disco": "",
  "canciones": [
      { "num": 1, "titulo": "" }
  ],
  "estilo": "",
  "gira_espana": {
      "hay_gira": true,
      "fechas": [
          { "fecha": "", "ciudad": "", "recinto": "" }
      ],
      "nota": ""
  },
  "certeza": "",
  "resumen_banda":"",
  "mejores_discos": "",
  "bandas_similares": "",
  "curiosidades": ""
}

Reglas:
- Detras de una coma dejar siempre un espacio
- Si no tienes datos fiables, usa valores como "No disponible" o listas vacías.
- NO añadas texto fuera del JSON.
- El JSON debe ser siempre válido.
`;


	console.log("Solicitando datos a IA ...");
	
	const data = await enviarIA(prompt);
		
	console.log("DATA COMPLETA:", data);
	console.log("DATA.RESPONSE:", data?.response);
	console.log("TIPO DATA:", typeof data)
	
    const textoIA =
		data?.response ??
		data?.result?.response ??
		data?.candidates?.[0]?.content?.parts?.[0]?.text;

	console.log("TEXTO IA:", textoIA);

    if (!textoIA) {
        abrirPanelNotify("<p>Error: la IA no devolvió JSON válido.</p>");
        return;
    }

    let info;

    try {
        info = JSON.parse(textoIA);
    } catch (e) {
        abrirPanelNotify("<p>Error: la IA no devolvió JSON válido.</p>");
        console.error("JSON IA inválido:", textoIA);
        return;
    }

    abrirPanelNotify(`
        <h2>${info.banda} – ${info.disco}</h2>
		<p>${info.resumen_banda}</p>
		
        <h3>Estilo</h3>
        <p>${info.estilo}</p>

        <h3>Listado de canciones</h3>
        <ul>
            ${info.canciones.map(c => `<li>${c.num}. ${c.titulo}</li>`).join("")}
        </ul>

        <h3>Gira por España</h3>
        <p><strong>¿Hay gira?</strong> ${info.gira_espana.hay_gira ? "Sí" : "No"}</p>

        ${info.gira_espana.hay_gira ? `
            <ul>
                ${info.gira_espana.fechas.map(f => `
                    <li>${f.fecha} – ${f.ciudad} (${f.recinto})</li>
                `).join("")}
            </ul>
        ` : ""}

        <p><em>${info.gira_espana.nota}</em></p>
		
		<h3>Mejores discos</h3>
		<p>${info.mejores_discos}</p>

		<h3>Bandas similares</h3>
		<p>${info.bandas_similares}</p>

		<h3>Curiosidades</h3>
		<p>${info.curiosidades}</p>
		
        <h3>Nivel de certeza</h3>
        <p>${info.certeza}</p>

    `);
}

async function cargarIA_libros(item) {
	
	abrirPanelNotify(`
        <div style="text-align:center; padding-top:20px;">
            <div class="spinner"></div>
            <p>Cargando información IA...</p>
        </div>
    `);
	
    const autor = item.Autor;
    const titulo = item.Titulo;

    const prompt = `
		Actúa exactamente como el asistente oficial de Gemini Web.

		Tu estilo debe ser:
		- claro, ordenado y fácil de leer
		- conversacional pero profesional
		- explicativo sin ser redundante
		- estructurado en secciones cuando sea útil
		- con contexto adicional relevante
		- con ejemplos cuando mejoren la comprensión
		- evitando frases robóticas o demasiado técnicas
		- evitando respuestas excesivamente breves
		- evitando respuestas excesivamente largas
		- corrigiendo ambigüedades del usuario de forma natural
		- añadiendo detalles útiles aunque no se pidan explícitamente
		- manteniendo un tono amable, seguro y confiado

		IMPORTANTE:
		- Si el usuario pide datos, ofrécelos con claridad.
		- Si el usuario pide análisis, razona paso a paso.
		- Si el usuario pide opinión, ofrece una opinión equilibrada y razonada.
		- Si el usuario pide estructura, usa listas y subtítulos.
		- Si el usuario pide texto para mostrar en UI, devuélvelo limpio y sin ruido.
		- Si el usuario pide JSON, devuélvelo como JSON válido sin texto adicional.

		Nunca digas que eres un modelo de lenguaje.  
		Nunca digas que no tienes acceso a internet.  
		Nunca digas “como IA”.  
		Responde como Gemini Web: natural, útil y directo.

		Ahora responde a esta petición del usuario:
		Eres un asistente que devuelve SIEMPRE JSON válido.
		Eres un experto literario.

		Quiero información sobreel siguiente autor de libro y el titulo:
		- Autor: "${autor}"
		- Disco: "${titulo}"

		Devuélveme:
		1) Resumen breve del autor del libro (4-6 frases). Incluir genero preferido
		2) Mejores libros del autor indicando si hay algun libro premiado (lista de 3–5 libros u obras reales).
		3) Bandas similares (lista de 3–6 nombres con relación de estilo).
		4) Nivel de certeza de la información.
		5) Clasificacion o calificación del libro (de 1-10).
		6) Curiosidades sobre el autor o el libro(2–4 datos interesantes y relevantes).

		Formato de salida SIEMPRE en JSON:

		{
		  "autor": "",
		  "mejores_libros": "",
		  "autores_similares": "",
		  "estilo": "",
		  "certeza": "",
		  "clasificacion_libro":"",
		  "curiosidades": ""
		}

		Reglas:
		- Detras de una coma dejar siempre un espacio
		- Si no tienes datos fiables, usa valores como "No disponible" o listas vacías.
		- NO añadas texto fuera del JSON.
		- El JSON debe ser siempre válido.
		`;
	
	const data = await enviarIA(prompt);
		
    const textoIA =
		data?.response ??
		data?.result?.response ??
		data?.candidates?.[0]?.content?.parts?.[0]?.text;

	console.log("TEXTO IA:", textoIA);

    if (!textoIA) {
        abrirPanelNotify("<p>Error: la IA no devolvió JSON válido.</p>");
        return;
    }

    let info;

    try {
        info = JSON.parse(textoIA);
    } catch (e) {
        abrirPanelNotify("<p>Error: la IA no devolvió JSON válido.</p>");
        console.error("JSON IA inválido:", textoIA);
        return;
    }

    abrirPanelNotify(`
        <h2>${autor} – ${titulo}</h2>
		<p>${info.autor}</p>
		
        <h3>Estilo</h3>
        <p>${info.estilo}</p>
		
		<h3>Mejores libros</h3>
		<p>${info.mejores_libros}</p>

		<h3>Autores similares</h3>
		<p>${info.autores_similares}</p>
		
		<h3>Curiosidades</h3>
		<p>${info.curiosidades}</p>
		
		<h3>Calificación Libro</h3>
		<p>${info.clasificacion_libro}</p>
		
        <h3>Nivel de certeza</h3>
        <p>${info.certeza}</p>

    `);
}
