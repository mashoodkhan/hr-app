# ⚡ HRCore — 3-Tier Employee Directory

A production-grade 3-tier app for DevOps practice.

```
┌─────────────────────────────────────────────────────────────┐
│  TIER 1  │  React + Vite + Nginx  │  hr-frontend  │ :30080  │
│          │  2 replicas, HPA       │               │         │
├─────────────────────────────────────────────────────────────┤
│  TIER 2  │  Node.js + Express     │  hr-backend   │  :3001  │
│          │  2 replicas, HPA       │               │         │
├─────────────────────────────────────────────────────────────┤
│  TIER 3  │  PostgreSQL 16         │  postgres     │  :5432  │
│          │  StatefulSet + PVC     │               │         │
└─────────────────────────────────────────────────────────────┘
```

## 📁 Project Structure

```
hr-app/
├── frontend/           # React + Vite app
│   ├── src/App.jsx     # Full employee directory UI
│   ├── Dockerfile      # Multi-stage build → nginx
│   └── nginx.conf      # SPA + /api proxy config
├── backend/            # Node.js / Express REST API
│   ├── src/index.js    # All routes + DB init + seeding
│   └── Dockerfile      # Multi-stage build
└── k8s/                # Kubernetes manifests (apply in order)
    ├── 00-namespace.yaml
    ├── 01-secret.yaml
    ├── 02-configmap.yaml
    ├── 03-postgres-pvc.yaml
    ├── 04-postgres.yaml        ← StatefulSet + headless svc
    ├── 05-backend.yaml         ← Deployment + ClusterIP svc
    ├── 06-frontend.yaml        ← Deployment + NodePort svc
    ├── 07-hpa.yaml             ← Auto-scaling both tiers
    ├── 08-ingress.yaml         ← nginx ingress
    └── 09-networkpolicy.yaml   ← tier isolation
```

---

## 🚀 Quick Start (Minikube)

```bash
# 1. Start minikube
minikube start --cpus=4 --memory=4096

# 2. Enable addons
minikube addons enable ingress
minikube addons enable metrics-server

# 3. Build images inside minikube's Docker
eval $(minikube docker-env)

docker build -t hr-backend:latest  ./backend
docker build -t hr-frontend:latest ./frontend

# 4. Update image names in manifests (use local images)
# In k8s/05-backend.yaml  → image: hr-backend:latest
# In k8s/06-frontend.yaml → image: hr-frontend:latest
# Also set imagePullPolicy: Never for both

# 5. Apply all manifests in order
kubectl apply -f k8s/

# 6. Watch pods come up
kubectl get pods -n hr-app -w

# 7. Access the app
minikube service hr-frontend-svc -n hr-app
# OR via NodePort:
minikube ip   # get node IP
# open http://<minikube-ip>:30080
```

---

## 🔧 Build & Push to a Registry

```bash
# Docker Hub example
docker build -t <your-dockerhub-user>/hr-backend:v1.0.0  ./backend
docker build -t <your-dockerhub-user>/hr-frontend:v1.0.0 ./frontend

docker push <your-dockerhub-user>/hr-backend:v1.0.0
docker push <your-dockerhub-user>/hr-frontend:v1.0.0

# Update image fields in 05-backend.yaml and 06-frontend.yaml
```

---

## 🛠️ DevOps Practice Scenarios

### Rolling Update (zero-downtime deploy)
```bash
# Simulate a new backend version
kubectl set image deployment/hr-backend \
  hr-backend=hr-backend:v1.1.0 -n hr-app

# Watch rollout
kubectl rollout status deployment/hr-backend -n hr-app

# Check history
kubectl rollout history deployment/hr-backend -n hr-app
```

### Rollback
```bash
kubectl rollout undo deployment/hr-backend -n hr-app
```

### Scale manually
```bash
kubectl scale deployment/hr-backend --replicas=4 -n hr-app
kubectl scale deployment/hr-frontend --replicas=3 -n hr-app
```

### Test HPA (auto-scale under load)
```bash
# Install hey: go install github.com/rakyll/hey@latest
hey -n 10000 -c 100 http://$(minikube ip):30080/

# Watch HPA scale up
kubectl get hpa -n hr-app -w
```

### Canary Deployment
```bash
# Deploy canary with 1 replica alongside stable (2 replicas)
# Total traffic split = 1/3 canary, 2/3 stable
kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: hr-backend-canary
  namespace: hr-app
spec:
  replicas: 1
  selector:
    matchLabels:
      app: hr-backend        # same label → same Service pool
      track: canary
  template:
    metadata:
      labels:
        app: hr-backend
        track: canary
    spec:
      containers:
        - name: hr-backend
          image: hr-backend:v1.1.0
          ports: [{containerPort: 3001}]
EOF
```

### DB Backup (from running pod)
```bash
kubectl exec -n hr-app postgres-0 -- \
  pg_dump -U hruser hrdb > hrdb_backup_$(date +%Y%m%d).sql
```

### Exec into pods
```bash
kubectl exec -it -n hr-app \
  $(kubectl get pod -n hr-app -l app=hr-backend -o jsonpath='{.items[0].metadata.name}') \
  -- sh

# Check DB from backend pod
kubectl exec -it -n hr-app postgres-0 -- psql -U hruser -d hrdb
```

### Port-forward for local debugging
```bash
# Backend API direct
kubectl port-forward -n hr-app svc/hr-backend-svc 3001:3001

# Frontend
kubectl port-forward -n hr-app svc/hr-frontend-svc 8080:80

# Postgres
kubectl port-forward -n hr-app svc/postgres-svc 5432:5432
```

### View logs
```bash
# Backend logs (all replicas)
kubectl logs -n hr-app -l app=hr-backend -f

# DB logs
kubectl logs -n hr-app postgres-0 -f
```

### Simulate pod failure (chaos)
```bash
kubectl delete pod -n hr-app \
  $(kubectl get pod -n hr-app -l app=hr-backend -o jsonpath='{.items[0].metadata.name}')
# ReplicaSet will restart it immediately — watch:
kubectl get pods -n hr-app -w
```

---

## 🔒 Security Notes

- Secrets are in `01-secret.yaml` as base64 — in production use **Sealed Secrets** or **External Secrets Operator** (AWS SSM / Vault)
- NetworkPolicies in `09-networkpolicy.yaml` isolate each tier
- Backend runs as non-root user (see Dockerfile)
- Postgres is headless and not exposed outside the cluster

---

## 🌐 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health + DB check |
| GET | `/api/stats` | Dashboard counts |
| GET | `/api/employees` | List all (supports `?search=&department=&status=`) |
| GET | `/api/employees/:id` | Get one |
| POST | `/api/employees` | Create |
| PUT | `/api/employees/:id` | Update |
| DELETE | `/api/employees/:id` | Delete |
| GET | `/api/departments` | List all with employee count |
| POST | `/api/departments` | Create |

---

## ☁️ EKS / GKE / AKS Notes

```yaml
# Change frontend Service type from NodePort to LoadBalancer:
spec:
  type: LoadBalancer   # cloud provider assigns external IP

# For EKS — use EBS StorageClass for PVC:
spec:
  storageClassName: gp2   # instead of 'standard'
```
