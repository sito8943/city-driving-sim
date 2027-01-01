import { useId } from "react";

import "./styles.css";

type SetupSliderProps = {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  onChange: (value: number) => void;
};

/** Labeled slider shown as a percentage */
function SetupSlider({
  label,
  hint,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
}: SetupSliderProps) {
  const id = useId();
  const percent = `${Math.round(value * 100)}%`;

  return (
    <div className="setup-slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{percent}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={percent}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <p id={`${id}-hint`}>{hint}</p>
    </div>
  );
}

export default SetupSlider;
