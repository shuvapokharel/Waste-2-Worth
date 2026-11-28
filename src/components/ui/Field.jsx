
import {
  useId,
  cloneElement,
  isValidElement
} from "react";

/*
  Label is linked to the control with htmlFor,
  so the accessible name is just the label text.

  Errors are announced and tied to the control
  with aria-describedby.
*/

export function Field({
  label,
  error,
  hint,
  children,
  id
}) {
  const gen = useId();
  const fid = id || gen;

  const inner =
    isValidElement(children) && children.type !== "div"
      ? cloneElement(children, {
          id: fid,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error
            ? fid + "-e"
            : undefined
        })
      : children;

  return (
    <div className={"field" + (error ? " bad" : "")}>
      <label htmlFor={fid}>
        {label}
      </label>

      {inner}

      {hint && !error && (
        <small className="mut">
          {hint}
        </small>
      )}

      {error && (
        <small
          id={fid + "-e"}
          className="err"
          role="alert"
        >
          {error}
        </small>
      )}
    </div>
  );
}
