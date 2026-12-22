package imageutil

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"testing"

	"github.com/gen2brain/webp"
)

func TestProcessEncodesWebPAndDownscales(t *testing.T) {
	// A non-square source larger than MaxDim on its longest edge.
	src := image.NewRGBA(image.Rect(0, 0, 2400, 1200))
	for y := 0; y < 1200; y++ {
		for x := 0; x < 2400; x++ {
			src.Set(x, y, color.RGBA{R: uint8(x), G: uint8(y), B: 128, A: 255})
		}
	}
	var in bytes.Buffer
	if err := jpeg.Encode(&in, src, nil); err != nil {
		t.Fatalf("encode jpeg: %v", err)
	}

	out, err := Process(&in)
	if err != nil {
		t.Fatalf("Process: %v", err)
	}

	img, err := webp.Decode(bytes.NewReader(out))
	if err != nil {
		t.Fatalf("result is not webp: %v", err)
	}
	if got := img.Bounds().Dx(); got != MaxDim {
		t.Errorf("width = %d, want %d", got, MaxDim)
	}
	if got := img.Bounds().Dy(); got != MaxDim/2 {
		t.Errorf("height = %d, want %d", got, MaxDim/2)
	}
	if out[0] != 'R' || out[1] != 'I' || out[2] != 'F' || out[3] != 'F' {
		t.Errorf("missing RIFF header: % x", out[:4])
	}
}

func TestProcessRejectsNonImage(t *testing.T) {
	if _, err := Process(bytes.NewReader([]byte("not an image at all"))); err == nil {
		t.Fatal("expected error for non-image input")
	}
}
