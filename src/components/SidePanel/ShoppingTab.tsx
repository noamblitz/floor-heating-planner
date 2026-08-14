import { useState } from 'react';
import { Check, Copy, ShoppingCart, TriangleAlert } from 'lucide-react';
import { useStore } from '../../state/store';
import { buildShoppingList, formatShoppingListText } from '../../export/shoppingList';

export default function ShoppingTab() {
  const zones = useStore((state) => state.zones);
  const purchaseSafetyPct = useStore((state) => state.purchaseSafetyPct);
  const setPurchaseSafetyPct = useStore((state) => state.setPurchaseSafetyPct);
  const [copied, setCopied] = useState(false);

  const list = buildShoppingList(zones, purchaseSafetyPct);

  const copy = async () => {
    await navigator.clipboard.writeText(formatShoppingListText(list));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (list.circuits.length === 0) {
    return (
      <div className="side-panel-tab-content">
        <section className="panel-section">
          <h2><ShoppingCart /> Shopping List</h2>
          <p className="panel-hint">Draw zones first — every zone with a spiral becomes one cut of pipe here.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="side-panel-tab-content">
      <section className="panel-section">
        <h2><ShoppingCart /> Shopping List</h2>

        <div className="setting-row">
          <label>Safety margin:</label>
          <input
            type="number"
            min={0}
            max={50}
            value={purchaseSafetyPct}
            onChange={(event) => setPurchaseSafetyPct(Number(event.target.value))}
          />
          <span>%</span>
        </div>

        <div className="shopping-cuts">
          {list.circuits.map((circuit) => (
            <div key={circuit.zoneId} className="shopping-cut">
              <div className="length-row total">
                <span>{circuit.name}</span>
                <span>cut {circuit.cutM} m</span>
              </div>
              <div className="length-row shopping-cut-detail">
                <span>
                  spiral {circuit.spiralM.toFixed(1)} m · leader {circuit.leaderM.toFixed(1)} m ·
                  +{list.safetyPct}%
                  {!circuit.routed && ' · leader not routed yet'}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="grand-total">
          <strong>
            Total pipe: {list.totalCutM} m in {list.circuits.length} cuts
          </strong>
          <div>Manifold: {list.portPairs} port pairs</div>
        </div>

        {list.unroutedCount > 0 && (
          <div className="warning">
            <TriangleAlert /> {list.unroutedCount} circuit{list.unroutedCount > 1 ? 's' : ''} without
            routed leaders — those cut lengths will grow once leaders are routed.
          </div>
        )}

        <button className="btn shopping-copy-btn" onClick={copy}>
          {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy as text'}
        </button>
      </section>
    </div>
  );
}
