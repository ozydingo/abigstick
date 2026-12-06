# Deploy

Pushes to `main` (and manual runs from the Actions tab) run `.github/workflows/publish.yml`. It builds the site and syncs `dist/` to `gs://www.abigstick.com`, the same as `make publish`.

The workflow authenticates with Workload Identity Federation: GitHub issues a short-lived OIDC token, and GCP trades it for a short-lived service-account token. No key is stored anywhere.

`make publish` still works locally with your own `gcloud` login.

## One-time GCP setup

Run these once with an account that can manage IAM in the project that owns the bucket.

```bash
PROJECT_ID="your-project-id"
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
REPO="ozydingo/abigstick"
BUCKET="gs://www.abigstick.com"
SA_NAME="abigstick-publisher"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
POOL="github"
PROVIDER="abigstick"

gcloud config set project "$PROJECT_ID"
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com
```

### 1. Create the service account

```bash
gcloud iam service-accounts create "$SA_NAME" \
  --display-name="abigstick GitHub Actions publisher"
```

### 2. Grant it write access to the bucket only

```bash
gcloud storage buckets add-iam-policy-binding "$BUCKET" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/storage.objectAdmin"
```

### 3. Create the Workload Identity pool and GitHub provider

The provider only accepts tokens from this repo's `main` branch. Tokens from any other repo or branch are rejected before they reach IAM.

```bash
gcloud iam workload-identity-pools create "$POOL" \
  --location="global" \
  --display-name="GitHub Actions"

gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
  --location="global" \
  --workload-identity-pool="$POOL" \
  --display-name="ozydingo/abigstick" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository == '${REPO}' && assertion.ref == 'refs/heads/main'"
```

### 4. Let the repo impersonate the service account

```bash
gcloud iam service-accounts add-iam-policy-binding "$SA_EMAIL" \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/attribute.repository/${REPO}"
```

### 5. Set the repo variables

These are identifiers, not secrets, so they go in repo **variables**.

```bash
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --repo "$REPO" \
  --body "projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}"

gh variable set GCP_SERVICE_ACCOUNT --repo "$REPO" --body "$SA_EMAIL"
```

Or set them in GitHub under Settings → Secrets and variables → Actions → Variables.

## Notes

- **Manual runs must target `main`.** The provider rejects tokens from other branches, so a `workflow_dispatch` run on a feature branch fails at the auth step. That is intended.
- **Unchanged files may be re-uploaded.** The build output gets fresh mtimes on every run, as it does locally. If upload volume ever matters, add `--checksums-only` to the rsync step to compare by MD5 instead.
- **If the rsync fails with a `storage.buckets.get` permission error**, grant `roles/storage.legacyBucketReader` on the bucket as well. `objectAdmin` covers object reads, writes, deletes and listing, but some `gcloud storage` versions also read bucket metadata.
