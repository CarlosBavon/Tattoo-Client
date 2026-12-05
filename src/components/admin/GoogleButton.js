import { useEffect, useRef, useState } from "react";
import { initGoogle } from "../../utils/googleIdentity";

function GoogleButton() {
  const holder = useRef(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let cancelled = false;
    initGoogle()
      .then((g) => {
        if (cancelled || !holder.current) return;
        g.renderButton(holder.current, { theme: "filled_black", size: "large", shape: "rectangular", text: "signin_with", width: 280 });
      })
      .catch((e) => setProblem(e.message));
    return () => { cancelled = true; };
  }, []);

  return (
    <div>
      <div ref={holder} className="google-btn" />
      {problem && <p className="server-error" role="alert">{problem}</p>}
    </div>
  );
}

export default GoogleButton;
