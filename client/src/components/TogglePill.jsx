import React from 'react';

export default function TogglePill({ mode = 'rings', onToggle, isRevealed = true }) {
  const isSpiral = mode === 'spiral';

  return (
    <div onClick={(event) => event.stopPropagation()} className={`layout-switch ${isSpiral ? 'is-spiral' : ''} ${isRevealed ? 'is-revealed' : ''}`}>
      <div className="layout-switch__pill" aria-hidden="true" />
      <button
        type="button"
        className={`layout-switch__btn ${!isSpiral ? 'is-active' : ''}`}
        onClick={() => onToggle('rings')}
        data-hover=""
      >
        RINGS
      </button>
      <button
        type="button"
        className={`layout-switch__btn ${isSpiral ? 'is-active' : ''}`}
        onClick={() => onToggle('spiral')}
        data-hover=""
      >
        SPIRAL
      </button>
    </div>
  );
}

