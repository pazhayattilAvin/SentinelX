"""Reproducible synthetic baseline. Does not estimate real-world reliability.
Fit six simultaneous sensor readings to a simulated 24 h event indicator.
The assumed event mechanism and the demo telemetry generator are independent
of any user file. Rebuild with numpy + scikit-learn from the project root.
"""
import json
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

r = np.random.default_rng(742)
n = 90000
load = r.normal(0, 1, n)
X = np.column_stack([r.normal(b+load*a,s) for b,a,s in [
    (68,7,6),(.30,.14,.125),(5.5,.4,.68),(1480,140,220),(6.5,1.4,1.6),(41,4,5)
]])
X = np.clip(X,[28,.03,1,250,.1,10],[110,1.25,10,2800,17,84])
logodds = -3.25+(X-[68,.3,5.5,1480,6.5,41]) @ [.087,3.55,.24,.00022,.077,.048]
within_24h = r.binomial(1,1/(1+np.exp(-logodds)))
scale = StandardScaler().fit(X)
model = LogisticRegression(tol=1e-9).fit(scale.transform(X),within_24h)
obj = dict(mean=scale.mean_.tolist(),sd=scale.scale_.tolist(),weights=model.coef_[0].tolist(),bias=model.intercept_[0],training=n,positives=int(within_24h.sum()),demo=True)
print(obj)
Path("dist/baseline.js").write_text("export default "+json.dumps(obj)+";\n")
