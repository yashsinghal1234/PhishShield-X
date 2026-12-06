import json
import threading
import numpy as np


class _ArrayResult:
    """Thin wrapper providing .numpy() compatibility with Keras tensor outputs."""
    def __init__(self, arr: np.ndarray):
        self._arr = arr

    def numpy(self) -> np.ndarray:
        return self._arr


class SimpleCharTokenizer:
    """Pure-Python equivalent of Keras char-level Tokenizer (zero TensorFlow import)."""

    def __init__(self, config: dict):
        self.word_index = config["word_index"]
        self.lower = bool(config.get("lower", True))
        self.oov_token = config.get("oov_token")
        self.num_words = config.get("num_words")
        self.oov_idx = self.word_index.get(self.oov_token) if self.oov_token else None

    @classmethod
    def from_json(cls, path: str) -> "SimpleCharTokenizer":
        with open(path, "r", encoding="utf-8") as f:
            return cls(json.load(f))

    def texts_to_sequences(self, texts):
        seqs = []
        wi = self.word_index
        oov = self.oov_idx
        nw = self.num_words
        lower = self.lower
        for text in texts:
            s = str(text).lower() if lower else str(text)
            seq = []
            for ch in s:
                idx = wi.get(ch)
                if idx is not None:
                    if nw is None or idx < nw:
                        seq.append(idx)
                    elif oov is not None:
                        seq.append(oov)
                elif oov is not None:
                    seq.append(oov)
            seqs.append(seq)
        return seqs


def pad_sequences_np(sequences, maxlen=180, padding="pre", truncating="pre", dtype="int32"):
    """Pure-NumPy equivalent of keras.preprocessing.sequence.pad_sequences."""
    out = np.zeros((len(sequences), maxlen), dtype=dtype)
    for idx, seq in enumerate(sequences):
        if not seq:
            continue
        if len(seq) > maxlen:
            trunc = seq[:maxlen] if truncating == "post" else seq[-maxlen:]
        else:
            trunc = seq
        n = len(trunc)
        if padding == "post":
            out[idx, :n] = trunc
        else:
            out[idx, maxlen - n:] = trunc
    return out


class TFLiteDeepPhishWrapper:
    """Thread-safe LiteRT/TFLite wrapper matching deep_phish_model(X, training=False).numpy()."""
    is_tflite = True
    input_shape = (None, 180)

    def __init__(self, model_path: str):
        from ai_edge_litert.interpreter import Interpreter
        self._lock = threading.Lock()
        self._interp = Interpreter(model_path=model_path)
        self._interp.allocate_tensors()
        self._in_detail = self._interp.get_input_details()[0]
        self._out_detail = self._interp.get_output_details()[0]

    def __call__(self, x, training=False):
        arr = np.asarray(x, dtype=self._in_detail["dtype"])
        with self._lock:
            self._interp.set_tensor(self._in_detail["index"], arr)
            self._interp.invoke()
            out = self._interp.get_tensor(self._out_detail["index"]).copy()
        return _ArrayResult(out)


class TFLiteM3Wrapper:
    """Thread-safe LiteRT/TFLite wrapper matching m3_early_fusion_model([v, l], training=False).numpy()."""
    is_tflite = True

    def __init__(self, model_path: str):
        from ai_edge_litert.interpreter import Interpreter
        self._lock = threading.Lock()
        self._interp = Interpreter(model_path=model_path)
        self._interp.allocate_tensors()
        self._v_detail = None
        self._l_detail = None
        for d in self._interp.get_input_details():
            if "qr_visual" in d["name"] or len(d["shape"]) == 4:
                self._v_detail = d
            else:
                self._l_detail = d
        self._out_detail = self._interp.get_output_details()[0]

    def __call__(self, inputs, training=False):
        v_raw, l_raw = inputs
        v_arr = np.asarray(v_raw, dtype=self._v_detail["dtype"])
        l_arr = np.asarray(l_raw, dtype=self._l_detail["dtype"])
        with self._lock:
            self._interp.set_tensor(self._v_detail["index"], v_arr)
            self._interp.set_tensor(self._l_detail["index"], l_arr)
            self._interp.invoke()
            out = self._interp.get_tensor(self._out_detail["index"]).copy()
        return _ArrayResult(out)
