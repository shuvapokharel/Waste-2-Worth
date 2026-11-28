
/*
  Text input that only accepts digits
  (and one decimal point when int={false}).

  Negative numbers, "e" and symbols cannot
  be typed or pasted.
*/

const clean = (v, int, code) => {
  v = String(v);

  if (int) {
    if (code) {
      return v.replace(/\D/g, "");
    }

    return v
      .replace(/\D/g, "")
      .replace(/^0+(?=\d)/, "");
  }

  let s = v.replace(/[^\d.]/g, "");

  const i = s.indexOf(".");

  if (i >= 0) {
    s =
      s.slice(0, i + 1) +
      s
        .slice(i + 1)
        .replace(/\./g, "")
        .slice(0, 2);
  }

  return s;
};

/*
  code: keep leading zeros
  (PIN / handover codes)
*/

export default function NumInput({
  value,
  onChange,
  int = true,
  code = false,
  ...p
}) {
  return (
    <input
      {...p}
      inputMode={int ? "numeric" : "decimal"}
      autoComplete="off"
      value={value}
      onChange={(e) =>
        onChange(clean(e.target.value, int, code))
      }
      onKeyDown={(e) => {
        if (
          ["-", "+", "e", "E"].includes(e.key) ||
          (int && e.key === ".")
        ) {
          e.preventDefault();
        }
      }}
    />
  );
}
