// CRONOGRAMA OFICIAL 2026
const crono2026 = {
    "0": { igv: "2026-01-16", sire: "2026-01-14" },
    "1": { igv: "2026-01-19", sire: "2026-01-15" },
    "2": { igv: "2026-01-20", sire: "2026-01-16" },
    "3": { igv: "2026-01-20", sire: "2026-01-16" },
    "4": { igv: "2026-01-21", sire: "2026-01-19" },
    "5": { igv: "2026-01-21", sire: "2026-01-19" },
    "6": { igv: "2026-01-22", sire: "2026-01-20" },
    "7": { igv: "2026-01-22", sire: "2026-01-20" },
    "8": { igv: "2026-01-23", sire: "2026-01-21" },
    "9": { igv: "2026-01-23", sire: "2026-01-21" },
    "BC": { igv: "2026-01-26", sire: "2026-01-22" }
};

let db = JSON.parse(localStorage.getItem('rucs_2026_pro')) || [];

// 1. CONSULTA Y AGREGAR INDIVIDUAL
async function agregarIndividual() {
    const ruc = document.getElementById('rucInput').value.trim();
    if (ruc.length !== 11) return alert("RUC inválido");

    const btn = document.querySelector('.btn-add');
    btn.innerText = "Consultando SUNAT...";
    btn.disabled = true;

    try {
        const proxy = "api.allorigins.win";
        const target = `e-consultaruc.sunat.gob.pe{ruc}`;
        const resp = await fetch(proxy + encodeURIComponent(target));
        const data = await resp.json();
        const doc = new DOMParser().parseFromString(data.contents, "text/html");
        
        let razon = doc.querySelector('.list-group-item-heading')?.innerText || doc.querySelector('h4')?.innerText;
        if (razon) razon = razon.replace(ruc + " - ", "").trim();
        else razon = prompt("No detectado. Ingrese Razón Social manual:");

        if (razon) registrarRuc(ruc, razon);
    } catch (e) {
        const manual = prompt("Error conexión. Ingrese Nombre manualmente:");
        if (manual) registrarRuc(ruc, manual);
    } finally {
        btn.innerText = "Consultar y Agregar";
        btn.disabled = false;
        document.getElementById('rucInput').value = '';
    }
}

// 2. CARGA MASIVA CSV
document.getElementById('fileInput').addEventListener('change', function(e) {
    const reader = new FileReader();
    reader.onload = (event) => {
        const lineas = event.target.result.split(/\r?\n/);
        lineas.forEach(linea => {
            const [ruc, razon] = linea.split(',');
            if (ruc && ruc.trim().length === 11) registrarRuc(ruc.trim(), razon?.trim() || "Sin Nombre");
        });
        alert("Carga masiva completada");
        render();
    };
    reader.readAsText(e.target.files[0]);
});

function registrarRuc(ruc, razon) {
    if (!db.some(i => i.ruc === ruc)) {
        db.push({ ruc, razon });
        localStorage.setItem('rucs_2026_pro', JSON.stringify(db));
        render();
    }
}

// 3. ORDENAR Y RENDERIZAR
function render() {
    const hoy = new Date(); hoy.setHours(0,0,0,0);
    const lista = document.getElementById('listaRucs');
    lista.innerHTML = '';

    // Ordenar por el SIRE (que vence antes)
    db.sort((a, b) => {
        const fA = new Date((crono2026[a.ruc.slice(-1)] || crono2026.BC).sire + "T00:00:00");
        const fB = new Date((crono2026[b.ruc.slice(-1)] || crono2026.BC).sire + "T00:00:00");
        return fA - fB;
    });

    db.forEach((item, idx) => {
        const crono = crono2026[item.ruc.slice(-1)] || crono2026.BC;
        let htmlVenc = '';

        [ {t: "SIRE", f: crono.sire}, {t: "IGV", f: crono.igv} ].forEach(v => {
            const fechaV = new Date(v.f + "T00:00:00");
            const diff = Math.ceil((fechaV - hoy) / (1000 * 60 * 60 * 24));
            
            let estilo = "alerta-naranja";
            if (diff === 1) { 
                estilo = "alerta-roja"; 
                dispararAlerta(item.razon, v.t); 
            } else if (diff <= 0) {
                estilo = ""; v.f += " (Vencido)";
            }
            htmlVenc += `<div class="${estilo}">${v.t}: ${v.f} (${diff >= 0 ? 'Faltan '+diff+' días' : 'Pasado'})</div>`;
        });

        lista.innerHTML += `
            <div class="ruc-card">
                <button class="btn-del" onclick="eliminar(${idx})">Eliminar</button>
                <strong>${item.razon}</strong><br><small>RUC: ${item.ruc}</small>
                <div style="margin-top:10px; font-size:13px;">${htmlVenc}</div>
            </div>`;
    });
}

function dispararAlerta(nom, tipo) {
    if (Notification.permission === "granted") {
        new Notification("⚠️ VENCIMIENTO MAÑANA", { body: `${tipo} de ${nom}` });
        new Audio('assets.mixkit.co').play().catch(()=>{});
    }
}

function eliminar(i) { db.splice(i,1); localStorage.setItem('rucs_2026_pro', JSON.stringify(db)); render(); }

window.onload = () => {
    if ("Notification" in window) Notification.requestPermission();
    render();
};
