# Serving Multiple Fine-Tuned Models from a Shared Base: Research Findings

**Date:** 2026-04-11
**Research Question:** Can we host a base model on GPU1 and fine-tuned adapter weights on GPU2, serving many "models" from just two GPUs?

---

## Table of Contents

1. [Background: How LoRA Fine-Tuning Works](#1-background-how-lora-fine-tuning-works)
2. [The Core Idea: Base + Adapter Separation](#2-the-core-idea-base--adapter-separation)
3. [Key Systems and Technologies](#3-key-systems-and-technologies)
4. [Academic Papers (OpenAlex)](#4-academic-papers-openalex)
5. [Answering the Research Question](#5-answering-the-research-question)
6. [Practical Architecture for 2 GPUs](#6-practical-architecture-for-2-gpus)
7. [Conclusion](#7-conclusion)

---

## 1. Background: How LoRA Fine-Tuning Works

[LoRA (Low-Rank Adaptation)](https://arxiv.org/abs/2106.09685) fine-tunes a large model by freezing the original weights and injecting small trainable rank-decomposition matrices into each transformer layer. Instead of updating the full weight matrix `W` (e.g., 4096x4096), LoRA learns two small matrices `A` (4096×r) and `B` (r×4096) where `r` (the rank) is typically 8-64. The output becomes:

```
y = Wx + BAx
```

This means:
- **Base model weights** are large (billions of parameters, tens of GB)
- **Adapter weights** are tiny (typically 0.1-1% of base model size, tens of MB)
- Multiple adapters can share one base model, each representing a different fine-tuned "model"

---

## 2. The Core Idea: Base + Adapter Separation

The user's question proposes:
- **GPU 1:** Hosts the base model weights
- **GPU 2:** Hosts many fine-tuned LoRA adapter weights
- At inference time, combine them to serve many different "models"

**This is conceptually close to what the field is doing, but the physical separation across GPUs works differently than a simple GPU1/GPU2 split.** The reason is that LoRA adapters modify the computation *within* each transformer layer — the adapter multiplication `BAx` must happen at the same point in the forward pass where `Wx` is computed. You can't run the base model on GPU1 to completion and then apply adapters on GPU2; the adapter computation is interleaved with every layer of the base model.

However, the field has developed several sophisticated alternatives that achieve the same goal of serving many models efficiently from shared infrastructure.

---

## 3. Key Systems and Technologies

### 3.1 S-LoRA: Serving Thousands of Concurrent LoRA Adapters

**Authors:** Ying Sheng, Shiyi Cao, Dacheng Li, et al. (UC Berkeley, Stanford, LMSYS)
**Published:** MLSys 2024 ([arXiv:2311.03285](https://arxiv.org/abs/2311.03285))
**Code:** [github.com/S-LoRA/S-LoRA](https://github.com/S-LoRA/S-LoRA)

**Architecture:**
- Base model stays on GPU permanently
- All LoRA adapters stored in **CPU main memory** (host RAM)
- Adapters fetched to GPU memory on-demand as requests arrive
- **Unified Paging**: A unified memory pool manages both adapter weights (varying ranks) and KV cache tensors (varying sequence lengths) to reduce GPU memory fragmentation
- Custom **CUDA kernels** for heterogeneous batching — different requests in the same batch can use different LoRA adapters
- Novel **tensor parallelism** strategy for multi-GPU setups

**Performance:**
- Serves **thousands** of concurrent LoRA adapters on a single GPU or across multiple GPUs
- 4x throughput improvement over HuggingFace PEFT and naive vLLM LoRA support
- Orders of magnitude more adapters served simultaneously

**Relevance to the question:** S-LoRA demonstrates that you don't need a dedicated GPU for adapters — adapters are so small they can live in CPU RAM and be swapped to GPU in milliseconds. The base model occupies the GPU(s), and adapters flow in/out dynamically.

---

### 3.2 Punica: Multi-Tenant LoRA Serving

**Authors:** Lequn Chen, Zihao Ye, Yongji Wu, et al. (University of Washington)
**Published:** MLSys 2024 ([arXiv:2310.18547](https://arxiv.org/abs/2310.18547))
**Code:** [github.com/punica-ai/punica](https://github.com/punica-ai/punica)

**Key Innovation — SGMV Kernel:**
- **Segmented Gather Matrix-Vector Multiplication (SGMV):** A custom CUDA kernel that batches GPU operations across *different* LoRA models in a single kernel launch
- The GPU stores one copy of the base model and applies different adapters to different requests simultaneously
- Negligible performance difference between batching same-LoRA vs. different-LoRA requests

**Performance:**
- **12x higher throughput** compared to state-of-the-art LLM serving systems
- Only **2ms additional latency** per token
- Fixed GPU cluster can serve orders of magnitude more "models"

**Relevance:** Punica's SGMV kernel is foundational — it proved that multi-adapter batching is practically free. This kernel is now used in LoRAX and has influenced vLLM's implementation.

---

### 3.3 LoRAX (LoRA eXchange) by Predibase

**Developer:** [Predibase](https://predibase.com)
**Code:** [github.com/predibase/lorax](https://github.com/predibase/lorax)
**Docs:** [predibase.github.io/lorax](https://predibase.github.io/lorax/)

**Architecture — Three Core Components:**

1. **Dynamic Adapter Loading:** Adapters loaded just-in-time at runtime from HuggingFace, local filesystem, or any storage. Only the base model is loaded at initialization.

2. **Heterogeneous Continuous Batching:** Requests for *different* adapters are packed into the same batch. A fair scheduling policy limits the number of "active" adapters N (bounded by GPU memory) and drains requests from their queues continuously.

3. **Tiered Weight Caching:** Adapter weights flow through a three-tier cache:
   - **GPU memory** (hot, lowest latency)
   - **CPU memory** (warm, LRU eviction from GPU)
   - **Disk** (cold, LRU eviction from CPU)

**Batching Implementations:**
- **Loop mode**: Simple iteration over adapters
- **SGMV mode** (from Punica): Only 20% latency increase even with 128 concurrent fine-tuned models

**Production Use:** Serves 100+ fine-tuned LLMs on a single GPU. Used by companies like Convirza for multi-LoRA agent serving at scale.

**Relevance:** LoRAX is the most production-ready open-source solution for multi-LoRA serving. It proves the pattern works at scale with dynamic loading.

---

### 3.4 vLLM Multi-LoRA Support

**Project:** [vLLM](https://docs.vllm.ai/en/latest/features/lora/)
**Docs:** [docs.vllm.ai/en/latest/features/lora](https://docs.vllm.ai/en/latest/features/lora/)

**Features:**
- Native multi-LoRA serving integrated into the vLLM engine
- Configuration via `OPTION_MAX_LORAS` (GPU-resident adapters) and `OPTION_MAX_CPU_LORAS` (CPU-offloaded adapters)
- **Hot-swapping**: Replace adapter weights in-place without interrupting inference (`load_inplace` parameter) — useful for reinforcement learning loops where adapters are continuously updated
- Per-request adapter selection with negligible switch time
- Supports LoRA adapters for vision-language models as well

**Recent Optimization — FastLibra (2025):**
- Unified HBM and main memory pool for LoRA adapters and KV caches
- Usage dependency tree for intelligent swap-in/out scheduling
- Addresses vLLM's 48.1% average invalid KV cache rate in multi-LoRA scenarios

**Relevance:** vLLM is the most widely deployed LLM serving engine. Its multi-LoRA support makes this pattern accessible to anyone already using vLLM.

---

### 3.5 CaraServe / Toppings: CPU-Assisted LoRA Serving

**CaraServe:** [arXiv:2401.11240](https://arxiv.org/abs/2401.11240) (2024)
**Toppings:** [USENIX ATC 2025](https://www.usenix.org/conference/atc25/presentation/li-suyi-toppings)

**Key Idea — Use CPUs as a Compute Resource, Not Just Storage:**
- Base model stays on GPU permanently
- LoRA adapters stored in CPU host memory
- When a new adapter request arrives, instead of waiting for the adapter to load to GPU:
  1. **Simultaneously** start computing the LoRA adaptation on the CPU (for the prefill phase)
  2. Load the adapter weights to GPU in the background
  3. Once loaded, switch to GPU for the decode phase
- **Rank-aware scheduling**: Profiling-based performance model predicts decoding latency for batches of heterogeneous LoRA adapters, enabling optimal scheduling

**Performance:**
- Eliminates cold-start penalty for new adapters
- Maximizes SLO (Service Level Objective) attainment across heterogeneous adapter workloads

**Relevance:** This is the closest to the "split across devices" idea — the CPU actively participates in adapter computation rather than just being storage. This pattern could theoretically extend to a second GPU.

---

### 3.6 dLoRA: Dynamic Request and Adapter Orchestration

**Authors:** Bingyang Wu et al. (Princeton, PKU)
**Published:** OSDI 2024 ([USENIX](https://www.usenix.org/conference/osdi24/presentation/wu-bingyang))

**Architecture:**
- Multiple GPU worker replicas, each hosting the base model
- Adapters dynamically **merged and unmerged** with the base model weights (not kept separate during inference)
- Requests and adapters **migrated** between workers based on load
- Favors using all available GPUs to minimize latency

**Key Insight:** Rather than keeping adapters separate from the base, dLoRA temporarily merges adapter weights into the base model weights (`W' = W + BA`) for the duration of serving that adapter. When switching to a different adapter, it unmerges and remerges. This avoids the per-layer overhead of separate LoRA computation.

---

### 3.7 HexGen-2: Disaggregated Serving on Heterogeneous GPUs

**Published:** ICLR 2025 ([OpenReview](https://openreview.net/forum?id=Cs6MrbFuMq))

**Architecture:**
- Disaggregates LLM inference into separate **prefill** and **decode** phases on different GPUs
- Graph partitioning and max-flow algorithms for optimal resource allocation
- Supports heterogeneous GPU clusters (mix of different GPU types)
- **Not specifically about LoRA**, but the disaggregated paradigm is relevant

**Performance:**
- 2.0x throughput improvement, 1.5x latency reduction, or 30% cost reduction vs. state-of-the-art

**Relevance:** Demonstrates that splitting model execution across GPUs is viable, though the split is by inference phase (prefill vs. decode) rather than by base vs. adapter.

---

### 3.8 LoRAServe: Cluster-Level LoRA Orchestration

**Published:** 2025 ([arXiv:2511.22880](https://arxiv.org/abs/2511.22880))

**Architecture:**
- Cluster orchestrator for serving LoRA adapters at scale
- Workload-aware dynamic adapter placement and routing
- Handles **rank diversity** (different adapters with different ranks)

**Performance:**
- Up to 2x higher throughput, 9x lower time-to-first-token
- Uses up to **50% fewer GPUs** under SLO constraints

---

### 3.9 Compress then Serve

**Authors:** Rickard Brüel Gabrielsson, Jiacheng Zhu, et al.
**Published:** ICML 2024/2025 ([arXiv:2407.00066](https://arxiv.org/abs/2407.00066))

**Key Innovation:**
- **Joint compression** of thousands of LoRA adapters into a shared basis
- Each adapter = shared basis matrices + adapter-specific scaling matrices
- Clusters of similar LoRAs compressed together
- Dramatically reduces the memory footprint of storing thousands of adapters

**Performance:**
- Tested with up to 1000 LoRAs
- Maintains 80% of single-LoRA throughput while serving thousands
- Compressed adapters preserve task performance

**Relevance:** Makes it feasible to store many more adapters in GPU memory simultaneously by compressing them, reducing the need for CPU/disk offloading.

---

### 3.10 Chameleon: Adaptive Caching and Scheduling for Many-Adapter Environments

**Authors:** Nikoleta Iliakopoulou, Jovan Stojkovic, et al.
**Published:** MICRO 2025 ([arXiv:2411.17741](https://arxiv.org/abs/2411.17741))

**Key Innovation:**
- Built on top of S-LoRA, adds **adaptive adapter caching** that exploits idle GPU memory to cache likely-reused adapters
- **Cost-aware eviction** suited for heterogeneous workloads with varying adapter sizes
- Non-preemptive **adapter-aware multi-level queue (MLQ) scheduler** to minimize head-of-line blocking

**Performance:**
- Reduces P99 TTFT latency by **80.7%**
- Improves throughput by **1.5x** under high load

---

### 3.11 LoRA-Inlaid: Multi-Task Quantization + Multi-Adapter Serving

**Authors:** Yifei Xia, Fangcheng Fu, et al.
**Published:** NeurIPS 2024 ([OpenReview](https://openreview.net/forum?id=HfpV6u0kbX))

**Key Innovation:**
- Prior quantization methods prevented the base LLM from being shared among tasks. LoRA-Inlaid solves this with **MLGPTQ**, a multi-task-aware quantization algorithm
- Quantized base model + multiple LoRA adapters without quality loss
- Multi-task scheduling guided by output length prediction and task grouping to minimize adapter switching

**Performance:**
- Up to **1.58x throughput**, **1.76x latency improvement**, and **10x SLO attainment** improvement

---

### 3.12 Additional Serving Frameworks

**SGLang** ([docs.sglang.ai](https://docs.sglang.ai/backend/lora.html)): High-performance framework from the LMSYS ecosystem. Multi-LoRA with tensor parallelism support. 2025-2026 roadmap includes LoRA support for MoE layers and dynamic adapter loading via filesystem resolver.

**NVIDIA NIM** ([developer.nvidia.com](https://developer.nvidia.com/blog/seamlessly-deploying-a-swarm-of-lora-adapters-with-nvidia-nim/)): Commercial inference microservice with static and dynamic LoRA support. Multi-tier adapter cache with tensor parallelism across GPUs.

**HuggingFace TGI**: Multi-LoRA support added in v2.0.6, but entered **maintenance mode** in December 2025. HuggingFace now recommends vLLM or SGLang.

### 3.13 Cloud/Managed Multi-LoRA Services

| Service | Key Feature | Scale |
|---------|------------|-------|
| **Together AI** | Cross-LoRA continuous batching + adapter prefetching | Hundreds of adapters at base model pricing |
| **Fireworks AI** | 100 simultaneous LoRA adaptations per deployment | Cresta: 1000s of LoRAs on Mixtral at 100x lower cost vs GPT-4 |
| **Anyscale (Ray Serve)** | Intelligent request routing with LRU adapter caching | Cloud storage (S3, GCS, Azure) adapter loading |
| **Cloudflare Workers AI** | Serverless LoRA inference, always-warm base models | Dynamic loading, rank up to 32 |
| **AWS SageMaker** | Efficient multi-tenant LoRA with vLLM backend | Production-grade managed infrastructure |

---

## 4. Academic Papers (OpenAlex)

| Paper | Authors | Year | DOI | Key Contribution |
|-------|---------|------|-----|------------------|
| S-LoRA: Serving Thousands of Concurrent LoRA Adapters | Sheng, Cao, Li et al. | 2023 | [10.48550/arxiv.2311.03285](https://doi.org/10.48550/arxiv.2311.03285) | Unified Paging, custom CUDA kernels for multi-adapter batching |
| Punica: Multi-Tenant LoRA Serving | Chen, Ye, Wu et al. | 2023 | [10.48550/arxiv.2310.18547](https://doi.org/10.48550/arxiv.2310.18547) | SGMV kernel enabling batched multi-LoRA inference with 12x throughput |
| LoRA Land: 310 Fine-tuned LLMs | Zhao, Wang, Abid et al. (Predibase) | 2024 | [10.48550/arxiv.2405.00732](https://doi.org/10.48550/arxiv.2405.00732) | Evaluation of 310 LoRA models; introduces LoRAX serving framework |
| Parameter-Efficient Fine-Tuning Survey | Han, Gao, Liu et al. | 2024 | [10.48550/arxiv.2403.14608](https://doi.org/10.48550/arxiv.2403.14608) | Comprehensive survey of PEFT techniques and system designs |
| A Survey on LoRA of Large Language Models | Mao, Ge, Fan et al. | 2024 | [10.1007/s11704-024-40663-9](https://doi.org/10.1007/s11704-024-40663-9) | Categorization of LoRA research including plugin mixing and serving |
| Predictive-LoRA | Ni, Yang, Qiu et al. | 2025 | [10.21203/rs.3.rs-8429888/v1](https://doi.org/10.21203/rs.3.rs-8429888/v1) | Proactive, fragmentation-aware serverless LoRA inference |
| mLoRA: Multi-LoRA Training with Pipeline Parallelism | Ye, Li, Hu et al. | 2023 | [10.48550/arxiv.2312.02515](https://doi.org/10.48550/arxiv.2312.02515) | Simultaneous multi-LoRA training across GPUs with 30% time reduction |
| Low-Rank Adaptation for Foundation Models: Review | Yang, Chen, Tao et al. | 2024 | [10.48550/arxiv.2501.00365](https://doi.org/10.48550/arxiv.2501.00365) | Comprehensive LoRA review beyond language models |
| LlamaFactory: Unified Efficient Fine-Tuning | Zheng, Zhang et al. | 2024 | [10.18653/v1/2024.acl-demos.38](https://doi.org/10.18653/v1/2024.acl-demos.38) | Unified framework for fine-tuning 100+ models efficiently |
| Efficient Generative LLM Serving Survey | Miao, Oliaro, Zhang et al. | 2023 | [10.48550/arxiv.2312.15234](https://doi.org/10.48550/arxiv.2312.15234) | Survey of algorithmic and system-level serving optimizations |
| Chameleon: Adaptive Caching for Many-Adapter LLM Inference | Iliakopoulou, Stojkovic et al. | 2024 | [arXiv:2411.17741](https://arxiv.org/abs/2411.17741) | Adaptive caching + MLQ scheduling; 80.7% P99 TTFT reduction (MICRO 2025) |
| LoRA-Inlaid: Multi-task LLM Quantization and Serving | Xia, Fu, Zhang et al. | 2024 | [NeurIPS 2024](https://openreview.net/forum?id=HfpV6u0kbX) | MLGPTQ quantization enabling shared quantized base + multi-adapter; 10x SLO improvement |
| LLM-Adapters: Adapter Family for PEFT | Hu, Wang, Lan et al. | 2023 | [EMNLP 2023](https://arxiv.org/abs/2304.01933) | Unified adapter taxonomy (series, parallel, prompt, reparameterization) |
| HexGen-2: Disaggregated Inference in Heterogeneous Environment | Jiang, Yan, Yao et al. | 2025 | [ICLR 2025](https://arxiv.org/abs/2502.07903) | Disaggregated prefill/decode across heterogeneous GPUs; 2x throughput |
| dLoRA: Dynamically Orchestrating Requests and Adapters | Wu, Zhu, Zhang et al. | 2024 | [OSDI 2024](https://www.usenix.org/conference/osdi24/presentation/wu-bingyang) | Dynamic merge/unmerge + cross-replica migration; 57.9x throughput over vLLM |

---

## 5. Answering the Research Question

### Can we host the base model on GPU1 and adapters on GPU2?

**Short answer: Not exactly as described, but better alternatives exist.**

### Why the naive split doesn't work

LoRA adapters are not a separate stage that runs after the base model. They modify the computation **within each transformer layer**. At every attention and feed-forward layer, the adapter adds its low-rank update:

```
output = W·x + B·A·x  (base + adapter, computed together per layer)
```

You cannot run all base model layers on GPU1, then apply all adapter layers on GPU2. The adapter computation is interleaved with every layer of the base model.

### What actually works with 2 GPUs

**Option A: Tensor Parallelism + Dynamic Adapter Loading (Recommended)**
- Split the base model across both GPUs using tensor parallelism (each GPU holds half of each layer)
- Store hundreds/thousands of LoRA adapters in CPU RAM (~10-100MB each)
- Dynamically load the needed adapter to both GPUs on demand
- Use S-LoRA or vLLM's multi-LoRA support
- **Result:** Both GPUs serve as one "super-GPU" for the base model, adapters flow in from CPU memory

**Option B: Pipeline Parallelism + Adapter Loading**
- GPU1 handles the first N layers of the base model, GPU2 handles the rest
- Each GPU loads the relevant adapter slices for its layers
- **Result:** Can fit a larger base model across 2 GPUs, with adapters loaded per-request

**Option C: Disaggregated Prefill/Decode (HexGen-2 style)**
- GPU1 specializes in prefill (processing input prompts)
- GPU2 specializes in decode (generating tokens)
- Both load the full base model (if it fits) or share it via parallelism
- Adapters loaded on whichever GPU is active for the current phase

**Option D: Replicated Base + Different Active Adapters**
- Each GPU hosts a full copy of the base model (if small enough)
- GPU1 and GPU2 keep different sets of "hot" adapters loaded
- A router directs requests to the GPU that has the needed adapter loaded
- dLoRA or LoRAServe can orchestrate this

### The key insight

**Adapters are tiny.** A LoRA adapter for a 7B model at rank 16 is only ~30MB. You could store **thousands** of adapters in 32GB of CPU RAM. The bottleneck is not adapter storage — it's the base model and KV cache that dominate GPU memory. The most efficient architecture is:

```
┌─────────────────────────────────────────────────┐
│                  CPU Main Memory                 │
│  ┌──────┐ ┌──────┐ ┌──────┐      ┌──────┐      │
│  │LoRA 1│ │LoRA 2│ │LoRA 3│ ...  │LoRA N│      │
│  └──┬───┘ └──┬───┘ └──┬───┘      └──┬───┘      │
│     │        │        │             │           │
│     └────────┴────────┴─────────────┘           │
│              Dynamic Loading (ms)                │
├─────────────────────────────────────────────────┤
│  GPU 1              │  GPU 2                    │
│  ┌────────────────┐ │ ┌────────────────┐        │
│  │ Base Model      │ │ │ Base Model      │       │
│  │ (layers 0-15)  │ │ │ (layers 16-31) │        │
│  │ + Active LoRA  │ │ │ + Active LoRA  │        │
│  │   slices       │ │ │   slices       │        │
│  └────────────────┘ │ └────────────────┘        │
│  ┌────────────────┐ │ ┌────────────────┐        │
│  │   KV Cache     │ │ │   KV Cache     │        │
│  └────────────────┘ │ └────────────────┘        │
└─────────────────────────────────────────────────┘
```

---

## 6. Practical Architecture for 2 GPUs

### Recommended Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Inference Engine | **vLLM** or **LoRAX** | Base model serving + multi-LoRA support |
| Adapter Storage | CPU RAM + optional disk | Store hundreds of adapters |
| GPU Parallelism | Tensor parallelism (vLLM) | Split base model across 2 GPUs |
| Adapter Loading | Dynamic, per-request | Load adapter in ~1-5ms from CPU |
| Batching | SGMV kernel (Punica) | Batch requests with different adapters |
| Scheduling | Rank-aware (Toppings) | Optimize for heterogeneous adapter ranks |

### Example Setup with vLLM

```bash
# Serve a 13B base model across 2 GPUs with multi-LoRA support
python -m vllm.entrypoints.openai.api_server \
    --model meta-llama/Llama-2-13b-hf \
    --tensor-parallel-size 2 \
    --enable-lora \
    --max-loras 8 \
    --max-cpu-loras 256 \
    --max-lora-rank 64
```

This configuration:
- Splits the 13B base model across both GPUs (tensor parallelism)
- Keeps 8 LoRA adapters hot on GPU
- Offloads up to 256 adapters to CPU memory
- Supports adapters up to rank 64
- Any incoming request specifies which LoRA adapter to use

### How many "models" can you serve?

With 2x 24GB GPUs (e.g., RTX 4090):
- **Base model:** ~13B parameters in FP16 (~26GB, split across 2 GPUs)
- **KV cache:** ~8-16GB across both GPUs (for concurrent requests)
- **Hot adapters on GPU:** ~4-8 adapters at rank 16 (~30MB each)
- **Cold adapters in CPU RAM:** **Hundreds to thousands** (limited only by host RAM)
- **Total effective "models":** Hundreds to thousands, all sharing the same 2 GPUs

---

## 7. Conclusion

### Key Findings

1. **The field has already solved this problem**, but with a different architecture than "base on GPU1, adapters on GPU2." The interleaved nature of LoRA computation means adapters must be applied within each transformer layer alongside the base model.

2. **The dominant pattern is: base model on GPU(s) + adapters in CPU memory, loaded dynamically.** This is what S-LoRA, Punica, LoRAX, and vLLM all implement. Adapters are so small (~30MB for a 7B model) that thousands can be stored in host RAM.

3. **Custom CUDA kernels (SGMV)** enable batching requests with different adapters in a single kernel launch, making multi-model serving nearly as efficient as single-model serving.

4. **CPU-assisted approaches (Toppings, CaraServe)** use the CPU not just for storage but for active computation — running adapter prefill on CPU while loading to GPU, eliminating cold-start latency.

5. **Compression (Compress then Serve)** can further reduce adapter footprint by 5-10x through shared-basis decomposition, allowing even more adapters to fit on GPU simultaneously.

6. **For 2 GPUs specifically**, the best approach is tensor parallelism across both GPUs for the base model, with adapter hot-loading from CPU memory. This lets you serve a larger base model and potentially hundreds of fine-tuned variants from just 2 GPUs.

### The Bottom Line

You don't need a dedicated GPU for adapters — they're too small to warrant one. Instead, **both GPUs should share the base model, and adapters should live in CPU RAM**, loaded on-demand in milliseconds. With tools like vLLM, LoRAX, or S-LoRA, this is production-ready today.

---

## Sources

- [S-LoRA Paper](https://arxiv.org/abs/2311.03285) | [GitHub](https://github.com/S-LoRA/S-LoRA) | [Blog](https://lmsys.org/blog/2023-11-15-slora/)
- [Punica Paper](https://arxiv.org/abs/2310.18547) | [GitHub](https://github.com/punica-ai/punica)
- [LoRAX by Predibase](https://github.com/predibase/lorax) | [Blog](https://predibase.com/blog/lora-exchange-lorax-serve-100s-of-fine-tuned-llms-for-the-cost-of-one)
- [vLLM LoRA Docs](https://docs.vllm.ai/en/latest/features/lora/)
- [CaraServe Paper](https://arxiv.org/abs/2401.11240)
- [Toppings (USENIX ATC 2025)](https://www.usenix.org/conference/atc25/presentation/li-suyi-toppings)
- [dLoRA (OSDI 2024)](https://www.usenix.org/conference/osdi24/presentation/wu-bingyang)
- [HexGen-2 (ICLR 2025)](https://openreview.net/forum?id=Cs6MrbFuMq)
- [LoRAServe](https://arxiv.org/abs/2511.22880)
- [Compress then Serve (ICML 2024)](https://arxiv.org/abs/2407.00066)
- [LoRA Land (Predibase)](https://arxiv.org/abs/2405.00732)
- [AWS Multi-Tenant LoRA Serving](https://aws.amazon.com/blogs/machine-learning/efficient-and-cost-effective-multi-tenant-lora-serving-with-amazon-sagemaker/)
- [FastLibra / vLLM Multi-LoRA Optimization](https://arxiv.org/html/2505.03756v1)
- [Anyscale Multi-LoRA Deployment](https://docs.anyscale.com/llm/serving/multi-lora)
- [Chameleon: Adaptive Caching for Many-Adapter Inference](https://arxiv.org/abs/2411.17741)
- [LoRA-Inlaid (NeurIPS 2024)](https://openreview.net/forum?id=HfpV6u0kbX)
- [SGLang LoRA Documentation](https://docs.sglang.ai/backend/lora.html)
- [NVIDIA NIM Multi-LoRA](https://developer.nvidia.com/blog/seamlessly-deploying-a-swarm-of-lora-adapters-with-nvidia-nim/)
- [Together AI Serverless Multi-LoRA](https://www.together.ai/blog/serverless-multi-lora-fine-tune-and-deploy-hundreds-of-adapters-for-model-customization-at-scale)
- [Fireworks AI Multi-LoRA](https://fireworks.ai/blog/multi-lora)
- [Cloudflare Workers AI LoRA](https://blog.cloudflare.com/fine-tuned-inference-with-loras/)
- [AWS SageMaker Multi-Tenant LoRA](https://aws.amazon.com/blogs/machine-learning/efficient-and-cost-effective-multi-tenant-lora-serving-with-amazon-sagemaker/)
