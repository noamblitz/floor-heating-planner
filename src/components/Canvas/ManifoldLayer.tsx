import { memo, useMemo } from 'react';
import { Circle, Group, Layer, Rect, Text } from 'react-konva';
import { Manifold, Zone } from '../../types';
import { useStore } from '../../state/store';
import { getManifoldLayout, manifoldAngleTowardPointer } from '../../geometry/manifoldRouting';
import { canvas } from '../../theme';

interface Props {
  manifold: Manifold | null;
  zones: Zone[];
  /** Screen pixels per millimetre, for sizing the grab handle in screen terms. */
  pxPerMm: number;
}

/*
 * The rotation grip is a control, so it's sized in screen pixels and stays grabbable at
 * any zoom. Everything else about the manifold is hardware and sized in millimetres, so
 * it keeps its proportions against the rooms around it as the drawing is zoomed.
 */
const HANDLE_RADIUS_PX = 5;
const HANDLE_OFFSET_PX = 18;
const LABEL_FONT_MM = 90;
const BODY_CORNER_RADIUS_MM = 40;

function ManifoldLayer({ manifold, zones, pxPerMm }: Props) {
  const updateManifoldPosition = useStore((state) => state.updateManifoldPosition);
  const setManifoldRotation = useStore((state) => state.setManifoldRotation);
  const toolMode = useStore((state) => state.toolMode);
  /*
   * Draggable outright while selecting — moving the manifold carries its connections with
   * it and leaves the routing intact, so there's nothing to guard against.
   *
   * Not while routing, though: there a click on the manifold is how a leader is connected,
   * and a draggable body would turn the smallest wobble during that click into a drag.
   */
  const draggable = toolMode === 'select';

  const layout = useMemo(
    () => (manifold ? getManifoldLayout(manifold, zones) : null),
    [manifold, zones],
  );

  if (!manifold || !layout) return <Layer />;

  const { x, y } = manifold.position;
  // The body is real hardware, so its size is in millimetres and zooms with the drawing.
  const width = layout.lengthMm;
  const height = layout.thicknessMm;
  const rotationDeg = manifold.rotationDeg ?? 0;
  const handleRadius = HANDLE_RADIUS_PX / pxPerMm;
  const handleOffset = HANDLE_OFFSET_PX / pxPerMm;

  return (
    <Layer>
      <Group
        x={x}
        y={y}
        offsetX={width / 2}
        offsetY={height / 2}
        rotation={rotationDeg}
        draggable={draggable}
        onDragEnd={(event) => {
          event.cancelBubble = true;
          updateManifoldPosition({
            x: event.target.x(),
            y: event.target.y(),
          });
        }}
      >
        <Rect
          width={width}
          height={height}
          fill={canvas.manifoldFill}
          stroke={canvas.manifoldStroke}
          strokeWidth={2}
          strokeScaleEnabled={false}
          cornerRadius={BODY_CORNER_RADIUS_MM}
        />
        <Circle
          x={width / 2}
          y={-handleOffset}
          radius={handleRadius}
          fill={canvas.manifoldHandleFill}
          stroke={canvas.manifoldHandleStroke}
          strokeWidth={1}
          strokeScaleEnabled={false}
          draggable
          onDragMove={(event) => {
            // The handle never actually travels — it is pinned back every move
            // and only steers the group's rotation.
            event.target.position({ x: width / 2, y: -handleOffset });

            /*
             * The angle must come from world coordinates, not from the
             * handle's position inside the group: the group's frame carries
             * the current rotation, so an angle read there and applied as the
             * new absolute rotation feeds back into itself and the manifold
             * spins away under the cursor.
             */
            const stage = event.target.getStage();
            const layer = event.target.getLayer();
            const pointer = stage?.getPointerPosition();
            if (!stage || !layer || !pointer) return;
            const world = layer.getAbsoluteTransform().copy().invert().point(pointer);
            const angle = manifoldAngleTowardPointer({ x, y }, world);
            if (angle !== null) setManifoldRotation(angle);
          }}
          onDragEnd={(event) => {
            event.cancelBubble = true;
            event.target.position({ x: width / 2, y: -handleOffset });
          }}
          onMouseEnter={(event) => {
            const container = event.target.getStage()?.container();
            if (container) container.style.cursor = 'grab';
          }}
          onMouseLeave={(event) => {
            const container = event.target.getStage()?.container();
            if (container) container.style.cursor = '';
          }}
        />
        <Text
          text="MANIFOLD"
          fontSize={LABEL_FONT_MM}
          fill={canvas.manifoldLabel}
          width={width}
          height={height}
          align="center"
          verticalAlign="middle"
        />
      </Group>
    </Layer>
  );
}

export default memo(ManifoldLayer);
