import os
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, roc_auc_score, brier_score_loss
from sklearn.pipeline import Pipeline
from xgboost import XGBClassifier
import joblib

# Define the expected path for the dataset
DATA_PATH = os.path.join("data", "emails.csv")
MODEL_PATH = "email_model.pkl"


def train():
    data_file = DATA_PATH if os.path.exists(DATA_PATH) else os.path.join("backend", "data", "emails.csv")
    if not os.path.exists(data_file):
        print(f"Error: Dataset not found at {DATA_PATH} or {data_file}")
        print("Please provide a CSV file with columns 'text' and 'label' (0 for Safe, 1 for Phishing).")
        return

    print(f"Loading dataset from {data_file}...")
    df = pd.read_csv(data_file)

    if 'text' not in df.columns or 'label' not in df.columns:
        print("Error: Dataset must contain 'text' and 'label' columns.")
        return

    df = df.dropna(subset=['text', 'label'])
    X = df['text'].astype(str)
    y = df['label'].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"Training XGBoost Email model on {len(X_train)} samples, testing on {len(X_test)} samples...")

    pipeline = Pipeline([
        ('tfidf', TfidfVectorizer(
            max_features=12000,
            ngram_range=(1, 2),
            sublinear_tf=True,
            stop_words='english',
        )),
        ('clf', XGBClassifier(
            n_estimators=250,
            max_depth=6,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric='logloss',
            tree_method='hist',
            random_state=42,
            n_jobs=-1,
        )),
    ])

    pipeline.fit(X_train, y_train)

    print("\n--- Model Evaluation on Unseen Test Split ---")
    y_pred = pipeline.predict(X_test)
    y_prob = pipeline.predict_proba(X_test)[:, 1]
    print(classification_report(y_test, y_pred, target_names=["Safe", "Phishing"], digits=4))
    auc = roc_auc_score(y_test, y_prob)
    brier = brier_score_loss(y_test, y_prob)
    print(f"Test ROC-AUC Score: {auc:.4f} | Brier Score: {brier:.4f}")

    out_path = MODEL_PATH if os.path.exists("features.py") else os.path.join("backend", MODEL_PATH)
    joblib.dump(pipeline, out_path, compress=3)
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"Model saved successfully to {out_path} ({size_mb:.2f} MB)!")


if __name__ == "__main__":
    train()
