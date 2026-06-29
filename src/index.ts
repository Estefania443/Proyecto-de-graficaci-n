import { Obj3D } from './Obj3D.js';
import { CvWireframe } from './CvWireFrame.js';

interface DatVertex {
  id: number;
  x: number;
  y: number;
  z: number;
}

interface DatModel {
  vertices: DatVertex[];
  faces: string[];
}

interface GroupRange {
  name: string;
  start: number;
  end: number;
}

const canvas = <HTMLCanvasElement>document.getElementById('circlechart');
const graphics = <CanvasRenderingContext2D>canvas.getContext('2d');
const fileInput = <HTMLInputElement>document.getElementById('file-input');
const openButton = <HTMLButtonElement>document.getElementById('open-window');
const closeButton = <HTMLButtonElement>document.getElementById('close-window');
const animateButton = <HTMLButtonElement>document.getElementById('animate-window');
const resetButton = <HTMLButtonElement>document.getElementById('reset-view');
const eyeDown = <HTMLButtonElement>document.getElementById('eyeDown');
const eyeUp = <HTMLButtonElement>document.getElementById('eyeUp');
const eyeLeft = <HTMLButtonElement>document.getElementById('eyeLeft');
const eyeRight = <HTMLButtonElement>document.getElementById('eyeRight');
const incrDist = <HTMLButtonElement>document.getElementById('incrDist');
const decrDist = <HTMLButtonElement>document.getElementById('decrDist');
const fileContent = <HTMLPreElement>document.getElementById('contenido-archivo');
const statusText = <HTMLParagraphElement>document.getElementById('status-text');

const movingGroups = ['Ventana_Deslizable'];
const maxSlide = 0.65;

let modelText = '';
let currentSlide = 0;
let viewTheta = 0.25;
let viewPhi = 1.15;
let viewRhoFactor = 3;
let animationId = 0;
let animationDirection = 1;

function parseDat(content: string): DatModel {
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

function serializeDat(model: DatModel): string {
  const vertices = model.vertices.map((vertex) =>
    `${vertex.id} ${vertex.x.toFixed(5)} ${vertex.y.toFixed(5)} ${vertex.z.toFixed(5)}`
  );

  return `${vertices.join('\n')}\nFaces:\n${model.faces.join('\n')}\n`;
}

function parseStructuredRanges(content: string): GroupRange[] {
  const ranges: GroupRange[] = [];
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

function getGroupIds(ranges: GroupRange[], groupNames: string[]): Set<number> {
  const ids = new Set<number>();

  for (const range of ranges) {
    if (groupNames.indexOf(range.name) === -1) continue;

    for (let id = range.start; id <= range.end; id++) {
      ids.add(id);
    }
  }

  return ids;
}

function slideWindow(model: DatModel, ranges: GroupRange[], distance: number): DatModel {
  const movingIds = getGroupIds(ranges, movingGroups);

  if (movingIds.size === 0) return model;

  return {
    vertices: model.vertices.map((vertex) => {
      if (!movingIds.has(vertex.id)) return vertex;

      return {
        ...vertex,
        x: vertex.x + distance
      };
    }),
    faces: [...model.faces]
  };
}

function convertForViewer(model: DatModel): DatModel {
  return {
    vertices: model.vertices.map((vertex) => ({
      ...vertex,
      y: vertex.z,
      z: vertex.y
    })),
    faces: [...model.faces]
  };
}

function renderScene() {
  if (!modelText) return;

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
  } catch (error) {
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

function setSlide(distance: number) {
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

function updateView(dTheta: number, dPhi: number, rhoFactor: number) {
  viewTheta += dTheta;
  viewPhi += dPhi;
  viewRhoFactor *= rhoFactor;
  renderScene();
}

function loadFile(file: File) {
  const reader = new FileReader();

  reader.onload = (event) => {
    stopAnimation();
    modelText = String(event.target?.result ?? '');
    fileContent.textContent = modelText;
    currentSlide = 0;
    renderScene();
  };

  reader.readAsText(file);
}

async function loadDefaultModel() {
  modelText = await fetch('./data/Bentana_estructurado.txt').then((response) => response.text());
  fileContent.textContent = modelText;
  renderScene();
}

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) loadFile(file);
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
  if (animationId) stopAnimation();
  else animateWindow();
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
