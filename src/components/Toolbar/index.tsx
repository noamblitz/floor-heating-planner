import {
    Link2,
    Maximize2,
    MousePointer2,
    RectangleHorizontal,
    Redo2,
    RulerDimensionLine,
    Undo2,
    Waypoints,
    Wrench,
} from 'lucide-react';
import { useStore as useZustandStore } from 'zustand';
import { redoDocument, undoDocument, useStore } from '../../state/store';
import { ToolMode } from '../../types';

const TOOL_OPTIONS: Array<{ mode: ToolMode; label: string; Icon: typeof Wrench }> = [
  { mode: 'select', label: 'Select', Icon: MousePointer2 },
  { mode: 'placeManifold', label: 'Manifold', Icon: Wrench },
  { mode: 'drawZone', label: 'Polygon zone', Icon: Waypoints },
  { mode: 'drawRect', label: 'Rect zone', Icon: RectangleHorizontal },
  { mode: 'routeLeader', label: 'Route Leaders', Icon: Link2 },
  { mode: 'measure', label: 'Measure', Icon: RulerDimensionLine },
];

export default function Toolbar() {
  const toolMode = useStore((state) => state.toolMode);
  const setToolMode = useStore((state) => state.setToolMode);
  const fitViewToContent = useStore((state) => state.fitViewToContent);
  const canUndo = useZustandStore(useStore.temporal, (state) => state.pastStates.length > 0);
  const canRedo = useZustandStore(useStore.temporal, (state) => state.futureStates.length > 0);

  return (
    <div className="top-toolbar-tools">
      <button
        className="btn tool-btn"
        onClick={() => undoDocument()}
        disabled={!canUndo}
        title="Undo (Ctrl/Cmd+Z)"
      >
        <Undo2 />
        Undo
      </button>
      <button
        className="btn tool-btn"
        onClick={() => redoDocument()}
        disabled={!canRedo}
        title="Redo (Ctrl/Cmd+Shift+Z)"
      >
        <Redo2 />
        Redo
      </button>
      {TOOL_OPTIONS.map(({ mode, label, Icon }) => (
        <button
          key={mode}
          className={`btn tool-btn ${toolMode === mode ? 'active' : ''}`}
          onClick={() => setToolMode(mode)}
        >
          <Icon />
          {label}
        </button>
      ))}
      <button
        className="btn tool-btn"
        onClick={() => fitViewToContent(window.innerWidth - 320, window.innerHeight - 44)}
        title="Zoom and pan to frame the whole drawing"
      >
        <Maximize2 />
        Fit View
      </button>
    </div>
  );
}
