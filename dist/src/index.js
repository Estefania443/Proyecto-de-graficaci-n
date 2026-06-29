var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { Obj3D } from './Obj3D.js';
import { CvWireframe } from './CvWireFrame.js';
const canvas = document.getElementById('circlechart');
const graphics = canvas.getContext('2d');
const fileInput = document.getElementById('file-input');
const openButton = document.getElementById('open-window');
const closeButton = document.getElementById('close-window');
const animateButton = document.getElementById('animate-window');
const resetButton = document.getElementById('reset-view');
const eyeDown = document.getElementById('eyeDown');
const eyeUp = document.getElementById('eyeUp');
const eyeLeft = document.getElementById('eyeLeft');
const eyeRight = document.getElementById('eyeRight');
const incrDist = document.getElementById('incrDist');
const decrDist = document.getElementById('decrDist');
const fileContent = document.getElementById('contenido-archivo');
const statusText = document.getElementById('status-text');
const movingGroups = ['Ventana_Deslizable'];
const maxSlide = 0.65;
let modelText = '';
let currentSlide = 0;
let viewTheta = 0.25;
let viewPhi = 1.15;
let viewRhoFactor = 3;
let animationId = 0;
let animationDirection = 1;
function parseDat(content) {
    const lines = content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    const facesIndex = lines.findIndex((line) => line.toLowerCase() === 'faces:');
    if (facesIndex === -1) {
        throw new Error('El archivo no tiene la seccion Faces:');
    }
    const vertices = lines.slice(0, facesIndex)
        .map((line) => line.split(/\s+/))
        .filter((parts) => parts.length >= 4 && parts.slice(0, 4).every((value) => Number.isFinite(Number(value))))
        .map((parts) => ({
        id: Number(parts[0]),
        x: Number(parts[1]),
        y: Number(parts[2]),
        z: Number(parts[3])
    }));
    const faces = lines.slice(facesIndex + 1)
        .filter((line) => /^-?\d/.test(line));
    return { vertices, faces };
}
function serializeDat(model) {
    const vertices = model.vertices.map((vertex) => `${vertex.id} ${vertex.x.toFixed(5)} ${vertex.y.toFixed(5)} ${vertex.z.toFixed(5)}`);
    return `${vertices.join('\n')}\nFaces:\n${model.faces.join('\n')}\n`;
}
function parseStructuredRanges(content) {
    const ranges = [];
    const pattern = /^#\s*Colección:\s*(.+?)\s*\(Vértices\s+(\d+)-(\d+)\)/i;
    for (const line of content.split(/\r?\n/)) {
        const match = line.trim().match(pattern);
        if (match) {
            ranges.push({
                name: match[1].trim(),
                start: Number(match[2]),
                end: Number(match[3])
            });
        }
    }
    return ranges;
}
function getGroupIds(ranges, groupNames) {
    const ids = new Set();
    for (const range of ranges) {
        if (groupNames.indexOf(range.name) === -1)
            continue;
        for (let id = range.start; id <= range.end; id++) {
            ids.add(id);
        }
    }
    return ids;
}
function slideWindow(model, ranges, distance) {
    const movingIds = getGroupIds(ranges, movingGroups);
    if (movingIds.size === 0)
        return model;
    return {
        vertices: model.vertices.map((vertex) => {
            if (!movingIds.has(vertex.id))
                return vertex;
            return Object.assign(Object.assign({}, vertex), { x: vertex.x + distance });
        }),
        faces: [...model.faces]
    };
}
function convertForViewer(model) {
    return {
        vertices: model.vertices.map((vertex) => (Object.assign(Object.assign({}, vertex), { y: vertex.z, z: vertex.y }))),
        faces: [...model.faces]
    };
}
function renderScene() {
    if (!modelText)
        return;
    try {
        const ranges = parseStructuredRanges(modelText);
        const originalModel = parseDat(modelText);
        const model = slideWindow(originalModel, ranges, currentSlide);
        const viewerModel = convertForViewer(model);
        const object = new Obj3D();
        object.read(serializeDat(viewerModel));
        object.theta = viewTheta;
        object.phi = viewPhi;
        object.rho = Math.min(object.rhoMax, Math.max(object.rhoMin, object.rhoMin * viewRhoFactor));
        const view = new CvWireframe(graphics, canvas);
        view.setObj(object);
        view.paint();
        const movingVertices = getGroupIds(ranges, movingGroups).size;
        statusText.textContent = `Vertices: ${model.vertices.length} | Ventana movil: ${movingVertices} | Desplazamiento: ${currentSlide.toFixed(2)}`;
    }
    catch (error) {
        statusText.textContent = error instanceof Error ? error.message : 'No se pudo leer el archivo';
    }
}
function stopAnimation() {
    if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = 0;
    }
    animateButton.textContent = 'Animar ventana';
}
function setSlide(distance) {
    currentSlide = distance;
    renderScene();
}
function animateWindow() {
    const tick = () => {
        currentSlide += animationDirection * 0.015;
        if (currentSlide >= maxSlide) {
            currentSlide = maxSlide;
            animationDirection = -1;
        }
        if (currentSlide <= 0) {
            currentSlide = 0;
            animationDirection = 1;
        }
        renderScene();
        animationId = requestAnimationFrame(tick);
    };
    animateButton.textContent = 'Pausar';
    animationId = requestAnimationFrame(tick);
}
function updateView(dTheta, dPhi, rhoFactor) {
    viewTheta += dTheta;
    viewPhi += dPhi;
    viewRhoFactor *= rhoFactor;
    renderScene();
}
function loadFile(file) {
    const reader = new FileReader();
    reader.onload = (event) => {
        var _a, _b;
        stopAnimation();
        modelText = String((_b = (_a = event.target) === null || _a === void 0 ? void 0 : _a.result) !== null && _b !== void 0 ? _b : '');
        fileContent.textContent = modelText;
        currentSlide = 0;
        renderScene();
    };
    reader.readAsText(file);
}
function loadDefaultModel() {
    return __awaiter(this, void 0, void 0, function* () {
        modelText = yield fetch('./data/Bentana_estructurado.txt').then((response) => response.text());
        fileContent.textContent = modelText;
        renderScene();
    });
}
fileInput.addEventListener('change', () => {
    var _a;
    const file = (_a = fileInput.files) === null || _a === void 0 ? void 0 : _a[0];
    if (file)
        loadFile(file);
}, false);
openButton.addEventListener('click', () => {
    stopAnimation();
    setSlide(maxSlide);
}, false);
closeButton.addEventListener('click', () => {
    stopAnimation();
    setSlide(0);
}, false);
animateButton.addEventListener('click', () => {
    if (animationId)
        stopAnimation();
    else
        animateWindow();
}, false);
resetButton.addEventListener('click', () => {
    stopAnimation();
    currentSlide = 0;
    viewTheta = 0.25;
    viewPhi = 1.15;
    viewRhoFactor = 3;
    renderScene();
}, false);
eyeDown.addEventListener('click', () => updateView(0, 0.1, 1), false);
eyeUp.addEventListener('click', () => updateView(0, -0.1, 1), false);
eyeLeft.addEventListener('click', () => updateView(-0.1, 0, 1), false);
eyeRight.addEventListener('click', () => updateView(0.1, 0, 1), false);
incrDist.addEventListener('click', () => updateView(0, 0, 1.2), false);
decrDist.addEventListener('click', () => updateView(0, 0, 0.85), false);
loadDefaultModel();
