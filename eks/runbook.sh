#!/bin/bash
# =============================================================================
#  HRCore — EKS Deploy & Destroy Runbook
#  Region: ap-south-1 (Mumbai)
# =============================================================================

CLUSTER_NAME="hr-app-cluster"
REGION="ap-south-1"
REGISTRY="<your-dockerhub-username>"   # 🔧 replace this
IMAGE_TAG="v1.0.0"

# ─────────────────────────────────────────────────────────────────────────────
# PRE-REQUISITES (run once on your laptop)
# ─────────────────────────────────────────────────────────────────────────────
prereqs() {
  echo "📦 Install required tools"

  # AWS CLI
  curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o awscliv2.zip
  unzip awscliv2.zip && sudo ./aws/install

  # eksctl
  curl --silent --location \
    "https://github.com/eksctl-io/eksctl/releases/latest/download/eksctl_Linux_amd64.tar.gz" \
    | tar xz -C /tmp
  sudo mv /tmp/eksctl /usr/local/bin

  # kubectl
  curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
  chmod +x kubectl && sudo mv kubectl /usr/local/bin

  # helm (for ALB controller)
  curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash

  echo "✅ Tools installed"
  aws --version && eksctl version && kubectl version --client && helm version
}

# ─────────────────────────────────────────────────────────────────────────────
# STEP 1 — Configure AWS credentials
# ─────────────────────────────────────────────────────────────────────────────
configure_aws() {
  aws configure
  # Enter: AWS Access Key ID
  #        AWS Secret Access Key
  #        Default region: ap-south-1
  #        Output format: json

  # Verify
  aws sts get-caller-identity
}

# ─────────────────────────────────────────────────────────────────────────────
# STEP 2 — Create EKS Cluster (~15 mins)
# ─────────────────────────────────────────────────────────────────────────────
create_cluster() {
  echo "🚀 Creating EKS cluster: $CLUSTER_NAME in $REGION"
  eksctl create cluster -f eks/cluster.yaml

  # Verify nodes are ready
  kubectl get nodes -o wide

  echo "✅ Cluster ready"
}

# ─────────────────────────────────────────────────────────────────────────────
# STEP 3 — Build & Push Docker images to Docker Hub
# ─────────────────────────────────────────────────────────────────────────────
build_and_push() {
  echo "🐳 Building and pushing images"

  docker login

  docker build -t $REGISTRY/hr-backend:$IMAGE_TAG  ./backend
  docker build -t $REGISTRY/hr-frontend:$IMAGE_TAG ./frontend

  docker push $REGISTRY/hr-backend:$IMAGE_TAG
  docker push $REGISTRY/hr-frontend:$IMAGE_TAG

  echo "✅ Images pushed"
  echo "   $REGISTRY/hr-backend:$IMAGE_TAG"
  echo "   $REGISTRY/hr-frontend:$IMAGE_TAG"
}

# ─────────────────────────────────────────────────────────────────────────────
# STEP 4 — Install AWS Load Balancer Controller
# ─────────────────────────────────────────────────────────────────────────────
install_alb() {
  chmod +x eks/install-alb-controller.sh
  ./eks/install-alb-controller.sh
}

# ─────────────────────────────────────────────────────────────────────────────
# STEP 5 — Deploy the app
# ─────────────────────────────────────────────────────────────────────────────
deploy_app() {
  echo "📦 Deploying HR App to EKS"

  # Update image names in manifests before applying
  sed -i "s|your-registry/hr-backend:latest|$REGISTRY/hr-backend:$IMAGE_TAG|g" k8s/05-backend.yaml
  sed -i "s|your-registry/hr-frontend:latest|$REGISTRY/hr-frontend:$IMAGE_TAG|g" k8s/06-frontend.yaml

  # Apply base manifests (skip local PV — use EKS PVC instead)
  kubectl apply -f k8s/00-namespace.yaml
  kubectl apply -f k8s/01-secret.yaml
  kubectl apply -f k8s/02-configmap.yaml

  # EKS-specific storage
  kubectl apply -f eks/storageclass.yaml
  kubectl apply -f eks/postgres-pvc-eks.yaml

  # Core workloads
  kubectl apply -f k8s/04-postgres.yaml
  kubectl apply -f k8s/05-backend.yaml
  kubectl apply -f k8s/06-frontend.yaml
  kubectl apply -f k8s/07-hpa.yaml
  kubectl apply -f k8s/09-networkpolicy.yaml

  # ALB ingress (instead of nginx ingress)
  kubectl apply -f eks/ingress-alb.yaml

  echo "⏳ Waiting for pods..."
  kubectl rollout status deployment/hr-backend  -n hr-app
  kubectl rollout status deployment/hr-frontend -n hr-app

  echo "✅ App deployed!"
}

# ─────────────────────────────────────────────────────────────────────────────
# STEP 6 — Get the public URL
# ─────────────────────────────────────────────────────────────────────────────
get_url() {
  echo "🌐 Waiting for ALB to be provisioned (~2 mins)..."
  sleep 30

  ALB_URL=$(kubectl get ingress hr-app-ingress -n hr-app \
    -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')

  echo ""
  echo "✅ App is live at: http://$ALB_URL"
  echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# USEFUL COMMANDS AFTER DEPLOY
# ─────────────────────────────────────────────────────────────────────────────
useful_commands() {
  # Check all pods
  kubectl get pods -n hr-app -o wide

  # Check all services
  kubectl get svc -n hr-app

  # Check ingress + ALB URL
  kubectl get ingress -n hr-app

  # Stream logs — backend
  kubectl logs -n hr-app -l app=hr-backend -f

  # Stream logs — frontend
  kubectl logs -n hr-app -l app=hr-frontend -f

  # Exec into backend pod
  kubectl exec -it -n hr-app \
    $(kubectl get pod -n hr-app -l app=hr-backend -o jsonpath='{.items[0].metadata.name}') -- sh

  # Exec into postgres
  kubectl exec -it -n hr-app postgres-0 -- psql -U hruser -d hrdb

  # Check HPA status
  kubectl get hpa -n hr-app

  # Check node resource usage
  kubectl top nodes
  kubectl top pods -n hr-app

  # Rolling update to new image version
  kubectl set image deployment/hr-backend \
    hr-backend=$REGISTRY/hr-backend:v1.1.0 -n hr-app

  # Rollback
  kubectl rollout undo deployment/hr-backend -n hr-app

  # Update kubeconfig (if you lose access)
  aws eks update-kubeconfig --name $CLUSTER_NAME --region $REGION
}

# =============================================================================
#  ██████  ███████ ███████ ████████ ██████   ██████  ██    ██
#  ██   ██ ██      ██         ██    ██   ██ ██    ██  ██  ██
#  ██   ██ █████   ███████    ██    ██████  ██    ██   ████
#  ██   ██ ██           ██    ██    ██   ██ ██    ██    ██
#  ██████  ███████ ███████    ██    ██   ██  ██████     ██
# =============================================================================
# ⚠️  THIS DELETES EVERYTHING — cluster, nodes, EBS volumes, ALB, VPC
# =============================================================================
destroy() {
  echo ""
  echo "⚠️  WARNING: This will DELETE the entire EKS cluster and all resources!"
  echo "Cluster: $CLUSTER_NAME | Region: $REGION"
  read -p "Type 'yes-delete' to confirm: " CONFIRM
  if [ "$CONFIRM" != "yes-delete" ]; then
    echo "Aborted."
    exit 0
  fi

  echo "🗑  Step 1/4 — Deleting app namespace (releases EBS volumes + ALB)"
  kubectl delete namespace hr-app --ignore-not-found

  echo "⏳ Waiting 30s for AWS to release EBS volumes and ALB..."
  sleep 30

  echo "🗑  Step 2/4 — Deleting ALB controller (cleans up load balancer)"
  helm uninstall aws-load-balancer-controller -n kube-system 2>/dev/null || true

  echo "🗑  Step 3/4 — Deleting IAM service account"
  eksctl delete iamserviceaccount \
    --cluster $CLUSTER_NAME \
    --region $REGION \
    --namespace kube-system \
    --name aws-load-balancer-controller 2>/dev/null || true

  echo "🗑  Step 4/4 — Deleting EKS cluster + node groups + VPC (~15 mins)"
  eksctl delete cluster \
    --name $CLUSTER_NAME \
    --region $REGION \
    --wait

  echo ""
  echo "✅ Cluster fully destroyed. No AWS charges will accrue."
  echo "   Verify in AWS Console → EKS, EC2, VPC, EBS that nothing remains."
}

# ─────────────────────────────────────────────────────────────────────────────
# COST ESTIMATE (ap-south-1)
# ─────────────────────────────────────────────────────────────────────────────
# EKS Control Plane:  $0.10/hr  = ~$72/month
# 3x t3.medium nodes: $0.052/hr = ~$112/month total
# EBS 20Gi gp3:       ~$2/month
# ALB:                ~$20/month
# ─────────────────────────────────────────────────────────────────────────────
# TOTAL ESTIMATE:     ~$206/month  |  ~$0.28/hr
# 💡 DESTROY when not practicing to avoid charges!
# ─────────────────────────────────────────────────────────────────────────────

# Uncomment the function you want to run:
# prereqs
# configure_aws
# create_cluster
# build_and_push
# install_alb
# deploy_app
# get_url
# destroy
