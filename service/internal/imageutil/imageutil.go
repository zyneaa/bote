// Package imageutil decodes uploaded photos, downscales them and re-encodes
// them as lossy WebP so the client never has to download raw originals.
package imageutil

import (
	"bytes"
	"errors"
	"image"
	"io"

	"golang.org/x/image/draw"

	"github.com/gen2brain/webp"

	// Image decoders (WebP decode is handled by gen2brain/webp below).
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
)

// MaxDim is the longest edge (px) an uploaded photo is scaled down to. Larger
// originals are proportionally resized; smaller ones are left as-is.
const MaxDim = 1600

// Quality is the lossy WebP quality (0-100).
const Quality = 80

// ErrDecode is returned when the payload is not a decodable image.
var ErrDecode = errors.New("imageutil: not a decodable image")

// Process decodes an image, downscales it to at most MaxDim on its longest
// edge and returns lossy WebP bytes.
func Process(r io.Reader) ([]byte, error) {
	raw, err := io.ReadAll(r)
	if err != nil {
		return nil, err
	}
	img, err := decode(raw)
	if err != nil {
		return nil, err
	}

	img = downscale(img, MaxDim)

	var buf bytes.Buffer
	if err := webp.Encode(&buf, img, webp.Options{Lossless: false, Quality: Quality}); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func decode(raw []byte) (image.Image, error) {
	if img, err := webp.Decode(bytes.NewReader(raw)); err == nil {
		return img, nil
	}
	img, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, ErrDecode
	}
	return img, nil
}

// downscale resizes img so its longest edge is at most max, preserving aspect
// ratio. Images already within bounds are returned unchanged.
func downscale(img image.Image, max int) image.Image {
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= max && h <= max {
		return img
	}

	nw, nh := w, h
	if w >= h {
		nw = max
		nh = h * max / w
	} else {
		nh = max
		nw = w * max / h
	}
	if nw < 1 {
		nw = 1
	}
	if nh < 1 {
		nh = 1
	}

	dst := image.NewNRGBA(image.Rect(0, 0, nw, nh))
	draw.CatmullRom.Scale(dst, dst.Bounds(), img, b, draw.Over, nil)
	return dst
}
