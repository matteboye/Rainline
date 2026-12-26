# Turns the raw skies from sky.c into the two JPGs the game loads.
import cv2, numpy as np
im = cv2.medianBlur(cv2.imread('sky_day.ppm'), 3).astype(np.float32) / 255
mx, mn = im.max(2), im.min(2); sat = (mx - mn) / np.maximum(mx, 1e-3)
k = np.clip((.42 - sat) / .3, 0, 1) * np.clip((mx - .45) / .2, 0, 1)
h = im.shape[0]; k *= np.clip((np.arange(h)[::-1] / h - .15) / .02, 0, 1)[:, None]
im = im + (1 - (1 - im) * .72 - im) * k[..., None]
cv2.imwrite('../assets/sky_day.jpg', np.clip(im * 255, 0, 255).astype(np.uint8), [1, 88])
cv2.imwrite('../assets/sky_storm.jpg', cv2.imread('sky_storm.ppm'), [1, 88])
