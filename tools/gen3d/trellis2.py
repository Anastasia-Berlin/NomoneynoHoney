import sys, shutil, os
from gradio_client import Client, handle_file
out = sys.argv[2]; os.makedirs(out, exist_ok=True)
c = Client('microsoft/TRELLIS.2', verbose=False, token=os.environ.get('HF_TOKEN'))  # Token nur aus der Umgebung, nie in Dateien
c.predict(api_name='/start_session')
pre = c.predict(handle_file(sys.argv[1]), api_name='/preprocess_image')
p = pre['path'] if isinstance(pre, dict) else pre
shutil.copy(p, os.path.join(out, 'preprocessed.png')); print('PRE', p, flush=True)
c.predict(handle_file(p), 42, '1024', 7.5, 0.7, 12, 5.0, 7.5, 0.5, 12, 3.0, 1.0, 0.0, 12, 3.0, api_name='/image_to_3d')
print('GENERATED', flush=True)
glb, dl = c.predict(250000, 2048, api_name='/extract_glb')
shutil.copy(glb, os.path.join(out, 'bunny_trellis2.glb')); print('GLB', os.path.getsize(glb), flush=True)
